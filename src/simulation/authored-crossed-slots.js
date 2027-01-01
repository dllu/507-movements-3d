import * as THREE from 'three';
import {
  PALETTE,
  markShadows,
  matte,
} from './primitives.js';

const FULL_CYCLE = 8;

function positiveModulo(value, modulus) {
  return ((value % modulus) + modulus) % modulus;
}

function wrappedCycleTime(time, period) {
  const cycles = time / period;
  if (Math.abs(cycles - Math.round(cycles)) < 1e-12) return 0;
  return positiveModulo(time, period);
}

function smootherStep01(value) {
  const u = THREE.MathUtils.clamp(value, 0, 1);
  return u ** 3 * (u * (u * 6 - 15) + 10);
}

function smootherStepFirstDerivative(value) {
  const u = THREE.MathUtils.clamp(value, 0, 1);
  return 30 * u ** 2 * (u - 1) ** 2;
}

function smootherStepSecondDerivative(value) {
  const u = THREE.MathUtils.clamp(value, 0, 1);
  return 60 * u * (u - 1) * (2 * u - 1);
}

function capsuleHole(startX, endX, workingRadius, bevel) {
  // ExtrudeGeometry grows material into holes by bevelSize. Size the
  // opening at the straight working surface, not at the flared mouth.
  const radius = workingRadius + bevel;
  const hole = new THREE.Path();
  hole.moveTo(startX, -radius);
  hole.absarc(startX, 0, radius, -Math.PI / 2, -Math.PI * 1.5, true);
  hole.lineTo(endX, radius);
  hole.absarc(endX, 0, radius, Math.PI / 2, -Math.PI / 2, true);
  hole.lineTo(startX, -radius);
  hole.closePath();
  return hole;
}

function centeredExtrusion(shape, depth, bevel) {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    bevelEnabled: bevel > 0,
    bevelSegments: 2,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments: 36,
    depth,
    steps: 1,
  });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

function makeAxialCylinder({
  depth,
  material,
  radius,
  role,
  segments = 56,
}) {
  const cylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, depth, segments),
    material,
  );
  cylinder.rotation.x = Math.PI / 2;
  cylinder.userData.role = role;
  return cylinder;
}

function makeSlottedArm({
  baseY,
  depth,
  end,
  holeRadius,
  material,
  outerRadius,
  role,
  start,
  z,
}) {
  const direction = end.clone().sub(start);
  const length = direction.length();
  // In arm coordinates the horizontal lip is oblique. Continue the
  // outside edge to it and flare the inside edge into the crossbar.
  const slope = direction.x / direction.y;
  const footX = (y) => -length / 2 + (baseY - start.y) * length / direction.y - slope * y;
  const r = outerRadius;
  const shape = new THREE.Shape();
  if (slope > 0) {
    shape.moveTo(footX(-r - 0.32), -r - 0.32);
    shape.quadraticCurveTo(footX(-r), -r, footX(-r) + 0.62, -r);
  } else {
    shape.moveTo(footX(-r), -r);
  }
  shape.lineTo(length / 2, -r);
  shape.absarc(length / 2, 0, r, -Math.PI / 2, Math.PI / 2, false);
  if (slope < 0) {
    shape.lineTo(footX(r) + 0.62, r);
    shape.quadraticCurveTo(footX(r), r, footX(r + 0.32), r + 0.32);
  } else {
    shape.lineTo(footX(r), r);
  }
  shape.closePath();
  const bevel = 0.025;
  shape.holes.push(capsuleHole(-length / 2, length / 2, holeRadius, bevel));
  const arm = new THREE.Mesh(
    centeredExtrusion(shape, depth, bevel),
    material,
  );
  const midpoint = start.clone().add(end).multiplyScalar(0.5);
  arm.position.set(midpoint.x, midpoint.y, z);
  arm.rotation.z = Math.atan2(direction.y, direction.x);
  arm.userData.actualThroughSlot = true;
  arm.userData.holeRadius = holeRadius;
  arm.userData.localSlotEnd = end.clone();
  arm.userData.localSlotStart = start.clone();
  arm.userData.outerRadius = outerRadius;
  arm.userData.role = role;
  return arm;
}

function pointToLineResidual(point, start, end) {
  const direction = end.clone().sub(start);
  const offset = point.clone().sub(start);
  return (direction.x * offset.y - direction.y * offset.x)
    / direction.length();
}

function officialStrokeState(time, travel) {
  const cycleTime = wrappedCycleTime(time, FULL_CYCLE);
  const phase = cycleTime / FULL_CYCLE;
  const activeDuration = FULL_CYCLE * 0.4;

  if (phase <= 0.4) {
    const u = phase / 0.4;
    return {
      acceleration:
        travel * smootherStepSecondDerivative(u) / activeDuration ** 2,
      cycleTime,
      phase,
      segment: 'outward-traverse',
      value: travel * smootherStep01(u),
      velocity: travel * smootherStepFirstDerivative(u) / activeDuration,
    };
  }
  if (phase <= 0.5) {
    return {
      acceleration: 0,
      cycleTime,
      phase,
      segment: 'outer-dwell',
      value: travel,
      velocity: 0,
    };
  }
  if (phase <= 0.9) {
    const u = (phase - 0.5) / 0.4;
    return {
      acceleration:
        -travel * smootherStepSecondDerivative(u) / activeDuration ** 2,
      cycleTime,
      phase,
      segment: 'inward-traverse',
      value: travel * (1 - smootherStep01(u)),
      velocity: -travel * smootherStepFirstDerivative(u) / activeDuration,
    };
  }
  return {
    acceleration: 0,
    cycleTime,
    phase,
    segment: 'inner-dwell',
    value: 0,
    velocity: 0,
  };
}

function equalOppositeCrossedSlotTraverse(movement) {
  const root = new THREE.Group();
  root.scale.setScalar(0.68);

  // The official animation publishes these endpoint coordinates. Recenter x
  // about 8.5 and keep its slot slope exactly: each roller moves 2.797846
  // units per 6 units of D, in the opposite horizontal direction from its
  // mate. The slots keep the animation's full 6-unit length.
  const sourceSymmetryX = 8.5;
  const sourcePinY = 11.250462;
  const innerHalfSpacing = sourceSymmetryX - 6.647792;
  const officialYokeTravel = 6;
  const officialRollerTravel = (sourceSymmetryX - 3.849946) - innerHalfSpacing;
  const rollerToYokeRatio = officialRollerTravel / officialYokeTravel;
  const slotLength = officialYokeTravel;
  // The animation lifts D the whole slot length, carrying its crossbar up
  // between the rollers into slot C. Brown keeps D well below the slot, so D
  // rises only until its crossbar stops a clear gap below the roller flanges.
  const yokeTravel = 3.6;
  const rollerTravel = rollerToYokeRatio * yokeTravel;
  const outerHalfSpacing = innerHalfSpacing + rollerTravel;
  const pinY = 2.2;
  const yokeStartY = -4;
  const slotTopY = pinY - yokeStartY;
  const slotBottomY = slotTopY - slotLength;
  const slotBottomHalfSpacing = innerHalfSpacing
    + rollerToYokeRatio * slotLength;
  const leftSlotTop = new THREE.Vector2(-innerHalfSpacing, slotTopY);
  const leftSlotBottom = new THREE.Vector2(-slotBottomHalfSpacing, slotBottomY);
  const rightSlotTop = new THREE.Vector2(innerHalfSpacing, slotTopY);
  const rightSlotBottom = new THREE.Vector2(slotBottomHalfSpacing, slotBottomY);
  const pinRadius = 0.5;
  // The two slots constrain the same pin. Allow a fine running fit for
  // the faceted ends of the slots without adding play to the centre law.
  const movingSlotRadius = pinRadius + 0.001;
  const fixedSlotHalfHeight = movingSlotRadius;
  const rollerRadius = 1.5;
  const yokeDepth = 0.32;
  const fixedFrameDepth = 0.34;
  const fixedFramePlaneZ = -0.38;
  const movingYokePlaneZ = 0.16;
  const axialPlateClearance = movingYokePlaneZ - yokeDepth / 2
    - (fixedFramePlaneZ + fixedFrameDepth / 2);

  const driverMaterial = matte(PALETTE.driver, {
    metalness: 0.15,
    roughness: 0.56,
  });
  const drivenMaterial = matte(PALETTE.driven, {
    metalness: 0.16,
    roughness: 0.5,
  });
  const frameMaterial = matte(PALETTE.frame, {
    metalness: 0.14,
    roughness: 0.68,
  });
  const inkMaterial = matte(PALETTE.ink, {
    metalness: 0.25,
    roughness: 0.46,
  });

  const fixedSlotFrame = new THREE.Group();
  fixedSlotFrame.userData.actualOpenChannel = true;
  fixedSlotFrame.userData.fixed = true;
  fixedSlotFrame.userData.role = 'fixed-horizontal-parallel-sided-slot-c';
  root.add(fixedSlotFrame);

  const railLength = 12.6;
  const railThickness = 0.72;
  const railCenterX = 0;
  // Brown draws slot C in ONE piece with its standard: the head's face swells
  // in smooth concave (circular) flares onto a bar whose slot is closed by a rounded end
  // just clear of the flares. Model that outline as a single extrusion (the
  // standard continuing down below Brown's break, the bar running on past
  // his crop to a closed end) so the bar visibly joins the head without
  // steps or seams. Coordinates are relative to the slot centreline.
  const barHalfHeight = fixedSlotHalfHeight + railThickness;
  const headLeftX = -8.05;
  const headRightX = -7.05;
  const headTopY = 2.6;
  // Each flare is a circular cove tangent to the head face and the bar edge.
  const flareFootX = -6.1;
  const flareRadius = flareFootX - headRightX;
  const standardBottomY = -9 - 1.1 - pinY;
  const barEndX = railCenterX + railLength / 2 + 3;
  const slotLeftCenterX = -5.6;
  const slotRightCenterX = barEndX - 0.62 - fixedSlotHalfHeight;
  const frameShape = new THREE.Shape();
  frameShape.moveTo(headLeftX, standardBottomY);
  frameShape.lineTo(headRightX, standardBottomY);
  frameShape.lineTo(headRightX, -barHalfHeight - flareRadius);
  frameShape.absarc(flareFootX, -barHalfHeight - flareRadius, flareRadius,
    Math.PI, Math.PI / 2, true);
  frameShape.lineTo(barEndX, -barHalfHeight);
  frameShape.lineTo(barEndX, barHalfHeight);
  frameShape.lineTo(flareFootX, barHalfHeight);
  frameShape.absarc(flareFootX, barHalfHeight + flareRadius, flareRadius,
    -Math.PI / 2, -Math.PI, true);
  frameShape.lineTo(headRightX, headTopY);
  frameShape.lineTo(headLeftX, headTopY);
  frameShape.closePath();
  const frameBevel = 0.018;
  frameShape.holes.push(capsuleHole(slotLeftCenterX, slotRightCenterX, fixedSlotHalfHeight, frameBevel));
  const slottedFrame = new THREE.Mesh(
    centeredExtrusion(frameShape, fixedFrameDepth, frameBevel),
    frameMaterial,
  );
  slottedFrame.position.set(0, pinY, fixedFramePlaneZ);
  slottedFrame.userData.innerSurfaceY = {
    lower: pinY - fixedSlotHalfHeight,
    upper: pinY + fixedSlotHalfHeight,
  };
  slottedFrame.userData.outerSurfaceY = {
    lower: pinY - barHalfHeight,
    upper: pinY + barHalfHeight,
  };
  slottedFrame.userData.slotEndsX = {
    left: slotLeftCenterX - fixedSlotHalfHeight,
    right: slotRightCenterX + fixedSlotHalfHeight,
  };
  slottedFrame.userData.flareFootX = flareFootX;
  slottedFrame.userData.role = 'fixed-one-piece-standard-and-slotted-bar-c';
  fixedSlotFrame.add(slottedFrame);

  const movingYoke = new THREE.Group();
  movingYoke.position.y = yokeStartY;
  movingYoke.userData.input = true;
  movingYoke.userData.role = 'vertically-translated-piece-d';
  root.add(movingYoke);

  // D's oblique cheeks are about twice the slot radius on the plate.
  const cheekRadius = 1.04;
  const lipTop = slotBottomY - movingSlotRadius - 0.06;
  const leftArm = makeSlottedArm({
    baseY: lipTop,
    depth: yokeDepth,
    end: leftSlotTop,
    holeRadius: movingSlotRadius,
    material: driverMaterial,
    outerRadius: cheekRadius,
    role: 'piece-d-left-oblique-slotted-arm',
    start: leftSlotBottom,
    z: movingYokePlaneZ,
  });
  const rightArm = makeSlottedArm({
    baseY: lipTop,
    depth: yokeDepth,
    end: rightSlotTop,
    holeRadius: movingSlotRadius,
    material: driverMaterial,
    outerRadius: cheekRadius,
    role: 'piece-d-right-oblique-slotted-arm',
    start: rightSlotBottom,
    z: movingYokePlaneZ,
  });
  movingYoke.add(leftArm, rightArm);

  // Brown places the lip of the crossbar below the rounded slot ends.
  // Its narrower web tapers back from the corners into the boss at D.
  const halfWidth = slotBottomHalfSpacing + (slotBottomY - lipTop) * rollerToYokeRatio
    + cheekRadius * Math.hypot(1, rollerToYokeRatio) + 0.03;
  const lipBottom = slotBottomY - cheekRadius - 0.04;
  const crossbar = new THREE.Mesh(
    new THREE.BoxGeometry(2 * halfWidth, lipTop - lipBottom, yokeDepth + 0.08),
    driverMaterial,
  );
  crossbar.position.set(0, (lipTop + lipBottom) / 2, movingYokePlaneZ);
  crossbar.userData.role = 'piece-d-horizontal-yoke-crossbar';
  movingYoke.add(crossbar);

  const web = new THREE.Shape();
  web.moveTo(-halfWidth, 0);
  web.lineTo(halfWidth, 0);
  web.quadraticCurveTo(halfWidth - 0.3, -0.32, halfWidth - 0.32, -0.74);
  web.lineTo(1.62, -0.74);
  web.quadraticCurveTo(1.08, -0.74, 0.8, -1.02);
  web.lineTo(-0.8, -1.02);
  web.quadraticCurveTo(-1.08, -0.74, -1.62, -0.74);
  web.lineTo(-halfWidth + 0.32, -0.74);
  web.quadraticCurveTo(-halfWidth + 0.3, -0.32, -halfWidth, 0);
  const lowerWeb = new THREE.Mesh(centeredExtrusion(web, yokeDepth - 0.06, 0), driverMaterial);
  lowerWeb.position.set(0, lipBottom, movingYokePlaneZ);
  lowerWeb.userData.role = 'piece-d-lower-stiffening-web';
  movingYoke.add(lowerWeb);

  const inputBlock = new THREE.Mesh(
    new THREE.BoxGeometry(1.78, 1.65, yokeDepth + 0.24),
    matte(driverMaterial.color.clone().multiplyScalar(0.72)),
  );
  inputBlock.position.set(0, lipTop - 0.785, movingYokePlaneZ);
  inputBlock.userData.role = 'piece-d-central-input-block';
  movingYoke.add(inputBlock);

  const inputStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.13, 2.2, 24),
    inkMaterial,
  );
  const stemTop = inputBlock.position.y - 0.79;
  inputStem.position.set(0, stemTop - 1.1, movingYokePlaneZ);
  inputStem.userData.role = 'external-vertical-input-stem-for-piece-d';
  movingYoke.add(inputStem);

  const makeRoller = (side) => {
    const label = side === 'left' ? 'a' : 'b';
    const roller = new THREE.Group();
    roller.userData.rotationalIndex = false;
    roller.userData.role = `roller-${label}-translating-collar-and-pin`;
    root.add(roller);

    const rearFlange = makeAxialCylinder({
      depth: 0.2,
      material: drivenMaterial,
      radius: rollerRadius,
      role: `roller-${label}-rear-retaining-flange`,
      segments: 72,
    });
    rearFlange.position.z = fixedFramePlaneZ - fixedFrameDepth / 2 - 0.12;
    roller.add(rearFlange);

    // The horizontal guides disappear behind the rollers. Both oblique
    // strips continue across them. Set each collar between C and D and
    // let just its pin come through D, clearing both edge bevels.
    const frontFlange = makeAxialCylinder({
      depth: 0.13,
      material: drivenMaterial,
      radius: rollerRadius,
      role: `roller-${label}-plain-front-flange-without-orientation-mark`,
      segments: 72,
    });
    frontFlange.position.z = fixedFramePlaneZ + fixedFrameDepth / 2 + axialPlateClearance / 2;
    frontFlange.userData.hasRadialIndex = false;
    roller.add(frontFlange);

    const pin = makeAxialCylinder({
      depth: 1.17,
      material: inkMaterial,
      radius: pinRadius,
      role: `roller-${label}-pin-through-both-slots`,
      segments: 48,
    });
    pin.position.z = -0.19;
    pin.userData.constrainedBy = [
      'fixed-horizontal-slot-c',
      `piece-d-${side}-oblique-slot`,
    ];
    roller.add(pin);

    return { frontFlange, pin, rearFlange, roller };
  };

  const leftRoller = makeRoller('left');
  const rightRoller = makeRoller('right');

  const stateAtTime = (time) => {
    const input = officialStrokeState(time, yokeTravel);
    const leftX = -innerHalfSpacing - rollerToYokeRatio * input.value;
    const rightX = -leftX;
    const leftVelocity = -rollerToYokeRatio * input.velocity;
    const rightVelocity = -leftVelocity;
    const leftAcceleration = -rollerToYokeRatio * input.acceleration;
    const rightAcceleration = -leftAcceleration;
    const yokeY = yokeStartY + input.value;
    const leftPinInYoke = new THREE.Vector2(leftX, pinY - yokeY);
    const rightPinInYoke = new THREE.Vector2(rightX, pinY - yokeY);
    const leftMovingSlotResidual = pointToLineResidual(
      leftPinInYoke,
      leftSlotBottom,
      leftSlotTop,
    );
    const rightMovingSlotResidual = pointToLineResidual(
      rightPinInYoke,
      rightSlotBottom,
      rightSlotTop,
    );

    return {
      cycleTime: input.cycleTime,
      fixedSlotResiduals: {
        left: 0,
        right: 0,
      },
      leftRollerAcceleration: new THREE.Vector2(leftAcceleration, 0),
      leftRollerCenter: new THREE.Vector2(leftX, pinY),
      leftRollerVelocity: new THREE.Vector2(leftVelocity, 0),
      midpoint: new THREE.Vector2((leftX + rightX) / 2, pinY),
      movingSlotParameters: {
        left: 1 - input.value / slotLength,
        right: 1 - input.value / slotLength,
      },
      movingSlotResiduals: {
        left: leftMovingSlotResidual,
        right: rightMovingSlotResidual,
      },
      phase: input.phase,
      rightRollerAcceleration: new THREE.Vector2(rightAcceleration, 0),
      rightRollerCenter: new THREE.Vector2(rightX, pinY),
      rightRollerVelocity: new THREE.Vector2(rightVelocity, 0),
      segment: input.segment,
      yokeAcceleration: input.acceleration,
      yokeDisplacement: input.value,
      yokeVelocity: input.velocity,
      yokeY,
    };
  };

  const solidClearanceAtTime = (time) => {
    const state = stateAtTime(time);
    return {
      axialPlateClearance,
      fixedSlotNormalClearance: fixedSlotHalfHeight - pinRadius,
      leftRollerToRightRollerClearance:
        state.rightRollerCenter.x - state.leftRollerCenter.x
        - 2 * rollerRadius,
      movingSlotNormalClearance: movingSlotRadius - pinRadius,
      pinSpansBothConstraintPlanes: true,
    };
  };

  root.userData.archetype =
    'vertically-translated-twin-oblique-slot-yoke-driving-equal-and-opposite-horizontal-rollers';
  root.userData.blocks = {
    crossbar,
    fixedSlotFrame,
    inputBlock,
    inputStem,
    leftArm,
    slottedFrame,
    leftRoller: leftRoller.roller,
    leftRollerFrontFlange: leftRoller.frontFlange,
    leftRollerPin: leftRoller.pin,
    lowerWeb,
    movingYoke,
    rightArm,
    rightRoller: rightRoller.roller,
    rightRollerFrontFlange: rightRoller.frontFlange,
    rightRollerPin: rightRoller.pin,
  };
  root.userData.hideGround = true;
  root.traverse(object => {
    for (const material of [].concat(object.material ?? [])) material.fog = false;
  });
  root.userData.cameraDistanceScale = 0.95;
  root.userData.cameraFitBounds = new THREE.Box3(
    new THREE.Vector3(-5.15, -4.25, -0.9),
    new THREE.Vector3(5.15, 6.25, 0.9),
  );
  root.userData.geometry = {
    axialPlateClearance,
    fixedFrameDepth,
    fixedFramePlaneZ,
    fixedSlotHalfHeight,
    innerHalfSpacing,
    leftSlotBottom,
    leftSlotTop,
    movingSlotRadius,
    movingYokePlaneZ,
    outerHalfSpacing,
    pinRadius,
    pinY,
    rightSlotBottom,
    rightSlotTop,
    rollerRadius,
    rollerToYokeRatio,
    rollerTravel,
    slotLength,
    sourcePinY,
    sourceSymmetryX,
    yokeDepth,
    yokeStartY,
    yokeTravel,
  };
  root.userData.mechanism =
    'vertical-piece-d-crosses-two-mirror-oblique-slots-with-fixed-horizontal-slot-c-to-place-rollers-a-and-b-equally-about-the-centerline';
  root.userData.reconstructionNote = 'The pins ride in the horizontal slot C and the two sloping slots of D. The slots have a small running clearance. Pin motion follows their centre lines without modelling friction or backlash. The shorter stroke keeps the crossbar below the rollers.';
  root.userData.rollerSpinConstraint = {
    renderedRadialIndex: false,
    status: 'indeterminate-without-loaded-face-and-bearing-detail',
    explanation:
      'the intersecting slots determine each pin center but do not identify a loaded rolling face or a bearing law, so no roller angular velocity can be inferred',
  };
  root.userData.solidClearanceAtTime = solidClearanceAtTime;
  root.userData.sourceAnimation = {
    available: true,
    coordinateWindow: [0, 0, 17, 17],
    officialEndpointCoordinates: {
      leftRollerEnd: [[3.849946, 11.250462], [4.349946, 11.250462]],
      leftRollerStart: [[6.647792, 11.250462], [7.147792, 11.250462]],
      rightRollerEnd: [[13.150054, 11.250462], [13.650054, 11.250462]],
      rightRollerStart: [[10.352208, 11.250462], [10.852208, 11.250462]],
      yokeEnd: [[14.357716, 8.5], [16.357716, 8.5]],
      yokeStart: [[14.357716, 2.5], [16.357716, 2.5]],
    },
    officialInterpolationKeyframes: [0, 0.4, 0.5, 0.9, 1],
    officialStateSequence: ['inner', 'outer', 'outer', 'inner', 'inner'],
    sourceUrl: movement.sourceUrl,
  };
  root.userData.sourceReference = {
    officialDescription: movement.description,
    plate252: {
      imageHeight: 525,
      imageWidth: 525,
      inferredTopology:
        'two mirror-image oblique slots in translated piece D intersect one fixed horizontal slot C at roller pins A and B',
      measurementUncertaintyPixels: 5,
      officialAnimationAvailable: true,
      rasterFixedSlotBounds: {
        bottom: 209,
        left: 20,
        right: 489,
        top: 115,
      },
      rasterInputDBounds: {
        bottom: 467,
        left: 264,
        right: 332,
        top: 391,
      },
      rasterRollers: [
        {
          centerX: 246,
          centerY: 154,
          innerRadius: 15,
          outerRadius: 52,
        },
        {
          centerX: 352,
          centerY: 154,
          innerRadius: 15,
          outerRadius: 52,
        },
      ],
      rasterYokeBounds: {
        bottom: 460,
        left: 91,
        right: 490,
        top: 100,
      },
      view:
        'front-elevation-through-fixed-horizontal-slot-oblique-yoke-slots-and-two-roller-pins',
    },
    primaryScan: {
      archiveIdentifier: 'fivehundredseven00browiala',
      descriptionPage: 65,
      edition: 21,
      illustrationPage: 64,
      publicationYear: 1908,
    },
    sourceUrl: movement.sourceUrl,
  };
  root.userData.stateAtTime = stateAtTime;
  root.userData.timeline = {
    cycleClosure: FULL_CYCLE,
    demonstrationPeriod: FULL_CYCLE,
    innerDwellEnd: FULL_CYCLE,
    inwardTraverseEnd: FULL_CYCLE * 0.9,
    inwardTraverseStart: FULL_CYCLE * 0.5,
    outerDwellEnd: FULL_CYCLE * 0.5,
    outwardTraverseEnd: FULL_CYCLE * 0.4,
    outwardTraverseStart: 0,
  };
  root.userData.transmission = {
    constraintCountPerRoller: 2,
    fixedGuide: 'horizontal-slot-c',
    input: 'vertical-translation-of-piece-d',
    output: 'equal-and-opposite-horizontal-translation-of-rollers-a-and-b',
    rollerToYokeDisplacementRatio: rollerToYokeRatio,
    speedLaw: 'xA=-1.852208-(2.797846/6)q; xB=-xA; 0<=q<=3.6',
  };

  const update = (time) => {
    const state = stateAtTime(time);
    movingYoke.position.y = state.yokeY;
    leftRoller.roller.position.set(
      state.leftRollerCenter.x,
      state.leftRollerCenter.y,
      0,
    );
    rightRoller.roller.position.set(
      state.rightRollerCenter.x,
      state.rightRollerCenter.y,
      0,
    );
    // The source supplies no loaded rolling face or bearing construction.
    // Keep both collars unindexed and do not fabricate angular motion.
    leftRoller.roller.rotation.z = 0;
    rightRoller.roller.rotation.z = 0;
    root.userData.constraints = {
      fixedSlotC: state.fixedSlotResiduals,
      movingObliqueSlots: state.movingSlotResiduals,
    };
    root.userData.kinematics = state;
  };
  const sweptBounds = new THREE.Box3();
  // Frame Brown's view: the one-piece frame counts only over the plate's
  // extent (head top to bottom flare, bar to the plate's right crop), not its
  // continuation below the break or past the crop.
  fixedSlotFrame.remove(slottedFrame);
  for (const time of [0, FULL_CYCLE * 0.4]) {
    update(time);
    root.updateMatrixWorld(true);
    sweptBounds.union(new THREE.Box3().setFromObject(root));
  }
  fixedSlotFrame.add(slottedFrame);
  sweptBounds.union(new THREE.Box3(
    new THREE.Vector3(-7.75, pinY - 2.6, fixedFramePlaneZ - fixedFrameDepth / 2),
    new THREE.Vector3(railLength / 2, pinY + 2.6, fixedFramePlaneZ + fixedFrameDepth / 2),
  ).applyMatrix4(root.matrixWorld));
  root.userData.cameraFitBounds = sweptBounds.expandByScalar(0.02);
  // Beyond the framed plate the parts Brown breaks off are whole: slot C's
  // bar (above) runs on to a closed end and the broken standard continues
  // down; D's stem runs down through a guide bush carried on an arm from
  // that standard (hidden by the source presentation).
  const bushTopY = -9;
  const bushArm = new THREE.Mesh(new THREE.BoxGeometry(7.05 - 0.33, 0.3, 0.3), frameMaterial);
  bushArm.position.set(-(7.05 + 0.33) / 2, bushTopY - 0.25, movingYokePlaneZ);
  bushArm.userData.role = 'fixed-arm-carrying-stem-guide-bush';
  const bushArmRoot = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, movingYokePlaneZ - fixedFramePlaneZ - fixedFrameDepth / 2 + 0.15), frameMaterial);
  bushArmRoot.position.set(-7.05 + 0.15, bushTopY - 0.25, (movingYokePlaneZ + fixedFramePlaneZ + fixedFrameDepth / 2 + 0.15) / 2 - 0.075);
  bushArmRoot.userData.role = 'fixed-arm-root-on-standard';
  const stemBush = new THREE.Mesh(new THREE.LatheGeometry([
    [0.16, -0.25], [0.33, -0.25], [0.33, 0.25], [0.16, 0.25], [0.16, -0.25],
  ].map(([x, y]) => new THREE.Vector2(x, y)), 40), frameMaterial);
  stemBush.position.set(0, bushTopY - 0.25, movingYokePlaneZ);
  stemBush.userData.role = 'fixed-guide-bush-for-piece-d-stem';
  fixedSlotFrame.add(bushArm, bushArmRoot, stemBush);
  // The stem is long enough to stay in its bush over the whole stroke.
  const stemLength = 9.2;
  inputStem.geometry.dispose();
  inputStem.geometry = new THREE.CylinderGeometry(0.13, 0.13, stemLength, 24);
  inputStem.position.y = stemTop - stemLength / 2;
  update(0);
  markShadows(root);
  return {
    root,
    update,
    cameraDirection: new THREE.Vector3(0, 0, 1),
  };
}

export function createAuthoredCrossedSlotMovement(movement) {
  if (movement.id !== 252) return null;
  const result = equalOppositeCrossedSlotTraverse(movement);
  result.root.userData.fidelity = 'authored';
  return result;
}

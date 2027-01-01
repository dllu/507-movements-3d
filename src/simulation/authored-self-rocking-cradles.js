import * as THREE from 'three';
import {
  CircularArcCurve3,
  PALETTE,
  makePulley,
  markShadows,
  matte,
  setSpin,
} from './primitives.js';

import {fitPistonGuide} from './piston-guide-parts.js';
import {makeBoredLinkRod} from './bored-link-rod.js';
import {replaceWithLaidRope} from './laid-rope.js';
import {groundBlock} from './ground-block.js';

const FULL_TURN = Math.PI * 2;
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const bandRadius = .038;
const postRadius = .115;

function cylinderAlongZ(radius, length, material, segments = 32) {
  const cylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, length, segments),
    material,
  );
  cylinder.rotation.x = Math.PI / 2;
  return cylinder;
}

// Both paths run from left to right. Drum contact is an exact circular arc
// with a common tangent at the crown, even when the arc is shorter than one
// segment of the final mesh.
function makeBand(material, role) {
  const band = new THREE.Group();
  band.userData.isBelt = true;
  band.userData.role = role;
  band.userData.crossSection = 'laid-rope';
  const rope = new THREE.Mesh(new THREE.BufferGeometry(), material);
  rope.userData.role = `${role}-laid-cord`;
  band.add(rope);
  band.userData.mesh = rope;
  band.userData.setRoute = (center, anchor, tangent, fromLeft, travel) => {
    const crown = new THREE.Vector3(0, tangent.distanceTo(center), 0);
    const radial = tangent.clone().sub(center);
    const sweep = -Math.atan2(Math.abs(radial.x), radial.y);
    const arc = new CircularArcCurve3(center, fromLeft ? radial : crown, Z_AXIS, sweep);
    arc.getLength = () => -sweep * crown.y;
    arc.getPointAt = arc.getPoint;
    // The cord seats just inside a round terminal. Its hidden ends contribute
    // a constant length, so the same payout law holds to either reference.
    const end = anchor.clone().lerp(tangent, (postRadius - .002) / anchor.distanceTo(tangent));
    const path = new THREE.CurvePath();
    if (fromLeft) {
      path.add(new THREE.LineCurve3(end, tangent));
      path.add(arc);
    } else {
      path.add(arc);
      path.add(new THREE.LineCurve3(tangent, end));
    }
    // CurvePath.getPoint already uses distance along the whole path.
    path.getPointAt = path.getPoint;
    const total = path.getLength(), wrap = arc.getLength();
    path.getTangentAt = (t, target = new THREE.Vector3()) => {
      const u = fromLeft ? 1 - (1 - t) * total / wrap : t * total / wrap;
      return arc.getTangent(THREE.MathUtils.clamp(u, 0, 1), target);
    };
    replaceWithLaidRope(rope, path, {radius: bandRadius, travel});
    band.userData.curve = path;
    band.userData.length = path.getLength();
  };
  return band;
}

// Measure a free span and its upper wrap from the crown of B to the post.
// x,y are relative to B. The gradient of length at a tangency is the free
// span's unit direction. The two independent coordinates are the rolling
// angle q and half the distance w between the two flexible post tips.
function measureLimb(side, q, w, height, rise, rollRadius, pitch) {
  const c = Math.cos(q), s = Math.sin(q);
  const rotatedX = side * w * c - height * s;
  const rotatedY = side * w * s + height * c;
  const x = rotatedX - rollRadius * q;
  const y = rotatedY + rise;
  const span = Math.sqrt(x * x + y * y - pitch * pitch);
  const wrap = Math.atan2(pitch, span) - Math.atan2(y, side * x);
  const nx = side * Math.sin(wrap), ny = Math.cos(wrap);
  const ux = side * ny, uy = -side * nx;
  const xq = -rotatedY - rollRadius, yq = rotatedX;
  const xw = side * c, yw = side * s;
  return {
    x, y, nx, ny, length: span + pitch * wrap,
    dq: ux * xq + uy * yq,
    dw: ux * xw + uy * yw,
    // Second derivative with the coordinate accelerations set to zero.
    curvature(qDot, wDot) {
      const transverse = nx * (xq * qDot + xw * wDot) + ny * (yq * qDot + yw * wDot);
      return transverse ** 2 / span - (ux * rotatedX + uy * rotatedY) * qDot ** 2
        + 2 * (uy * xw - ux * yw) * qDot * wDot;
    },
  };
}

// Invert the same two length derivatives for position, speed and acceleration.
function solvePair(left, right, dc, dd) {
  const det = left.dq * right.dw - left.dw * right.dq;
  return {
    angle: (right.dw * dc - left.dw * dd) / det,
    width: (left.dq * dd - right.dq * dc) / det,
  };
}

function selfRockingCradle(movement) {
  const root = new THREE.Group();
  const cycleDuration = 4;
  const inputAngularSpeed = FULL_TURN / cycleDuration;
  // The two plain wheels share the band plane just ahead of the rocker.
  // Only the pin heads and the connecting rod need a second moving plane.
  const rockerZ = -.10, rockerDepth = .44;
  const rockerFront = rockerZ + rockerDepth / 2;
  const inputWidth = .20, outputWidth = .22;
  const bandZ = rockerFront + .015 + outputWidth / 2;
  const inputCenter = new THREE.Vector3(0, -1.02, bandZ);
  const outputCenter = new THREE.Vector3(0, 1.15, bandZ);
  const groundPivotDistance = outputCenter.y - inputCenter.y;
  const inputCrankRadius = 0.37;
  const outputPinRadius = 0.94;
  const outputWheelRadius = 1.18;
  const outerDeadCenterDistance = Math.hypot(
    groundPivotDistance,
    outputPinRadius,
  );
  const connectingRodLength = outerDeadCenterDistance - inputCrankRadius;
  const sourceInputAngle = Math.atan2(
    groundPivotDistance,
    outputPinRadius,
  );
  const outputMaximumAngle = 0;
  const outputMinimumAngle = Math.asin((
    (connectingRodLength - inputCrankRadius) ** 2
      - groundPivotDistance ** 2
      - outputPinRadius ** 2
  ) / (2 * groundPivotDistance * outputPinRadius));
  const outputCenterAngle = (
    outputMinimumAngle + outputMaximumAngle
  ) / 2;
  const innerDeadCenterInputAngle = Math.atan2(
    groundPivotDistance
      + outputPinRadius * Math.sin(outputMinimumAngle),
    outputPinRadius * Math.cos(outputMinimumAngle),
  ) + Math.PI;
  const outputAngularStroke = outputMaximumAngle - outputMinimumAngle;
  const bandPitchRadius = outputWheelRadius + bandRadius + .0002;
  const rockerRollRadius = 3.68;
  // Brown's rocker top lies at A's lowest point (A radius 0.59, half of B),
  // so the cradle sits 0.12 lower than the p62 build and the standards are
  // 0.12 taller to keep the band attachments C and D where Brown draws them.
  const groundY = -2.72;
  const cradleCenterY = groundY + rockerRollRadius;
  // The unloaded standards stand just outside the maximum working span.
  // A little inward preload keeps the cord taut at both extremes.
  const postHeight = 1.17, postHalfSpan = 2.02, unloadedHalfSpan = 2.024;
  const leftPostLocal = new THREE.Vector2(-postHalfSpan, postHeight);
  const rightPostLocal = new THREE.Vector2(postHalfSpan, postHeight);
  const limb = (side, q, w) => measureLimb(side, q, w, postHeight,
    cradleCenterY - outputCenter.y, rockerRollRadius, bandPitchRadius);
  const neutral = limb(-1, 0, postHalfSpan);
  // At the two stroke ends the standards relax outward by less than .004.
  // Equal tip flex accounts for the small common length change while the
  // differential component drives the circular shoe. No stretch or slip.
  function solveRocker(payout) {
    let angle = payout / neutral.dq, width = postHalfSpan;
    for (let i = 0; i < 5; i++) {
      const left = limb(-1, angle, width), right = limb(1, angle, width);
      const dc = neutral.length + payout - left.length;
      const dd = neutral.length - payout - right.length;
      if (Math.max(Math.abs(dc), Math.abs(dd)) < 2e-15) return {angle, width, left, right};
      const correction = solvePair(left, right, dc, dd);
      angle += correction.angle;
      width += correction.width;
    }
    throw new Error('419 could not close both drum-to-post paths');
  }
  const cradleAngularAmplitude = solveRocker(bandPitchRadius * outputAngularStroke / 2).angle;

  const stateAtInputAngle = (
    inputAngle,
    inputSpeed = inputAngularSpeed,
    inputAcceleration = 0,
  ) => {
    const inputRadial = new THREE.Vector3(
      Math.cos(inputAngle),
      Math.sin(inputAngle),
      0,
    );
    const inputTangent = new THREE.Vector3(
      -inputRadial.y,
      inputRadial.x,
      0,
    );
    const inputPin = inputCenter.clone().addScaledVector(
      inputRadial,
      inputCrankRadius,
    );
    const inputPinVelocity = inputTangent.clone().multiplyScalar(
      inputCrankRadius * inputSpeed,
    );
    const inputPinAcceleration = inputTangent.clone().multiplyScalar(
      inputCrankRadius * inputAcceleration,
    ).addScaledVector(
      inputRadial,
      -inputCrankRadius * inputSpeed ** 2,
    );

    const centerToInput = inputPin.clone().sub(outputCenter);
    const centerDistance = centerToInput.length();
    const centerDirection = centerToInput.clone().multiplyScalar(
      1 / centerDistance,
    );
    const circleAlong = (
      outputPinRadius ** 2
        - connectingRodLength ** 2
        + centerDistance ** 2
    ) / (2 * centerDistance);
    const circleHeight = Math.sqrt(Math.max(
      0,
      outputPinRadius ** 2 - circleAlong ** 2,
    ));
    const circleBase = outputCenter.clone().addScaledVector(
      centerDirection,
      circleAlong,
    );
    const circleNormal = new THREE.Vector3(
      -centerDirection.y,
      centerDirection.x,
      0,
    );
    const candidateA = circleBase.clone().addScaledVector(
      circleNormal,
      circleHeight,
    );
    const candidateB = circleBase.clone().addScaledVector(
      circleNormal,
      -circleHeight,
    );
    const outputPin = candidateA.x > candidateB.x
      ? candidateA
      : candidateB;
    const outputRadial = outputPin.clone().sub(outputCenter)
      .multiplyScalar(1 / outputPinRadius);
    const outputTangent = new THREE.Vector3(
      -outputRadial.y,
      outputRadial.x,
      0,
    );
    const outputAngle = Math.atan2(outputRadial.y, outputRadial.x);
    const connectingRodVector = outputPin.clone().sub(inputPin);
    const outputVelocityCoefficient = connectingRodVector.dot(
      outputTangent,
    ) * outputPinRadius;
    const outputAngularSpeed = connectingRodVector.dot(inputPinVelocity)
      / outputVelocityCoefficient;
    const outputPinVelocity = outputTangent.clone().multiplyScalar(
      outputPinRadius * outputAngularSpeed,
    );
    const relativePinVelocity = outputPinVelocity.clone()
      .sub(inputPinVelocity);
    const outputAngularAcceleration = (
      connectingRodVector.dot(inputPinAcceleration)
        + connectingRodVector.dot(outputRadial)
          * outputPinRadius * outputAngularSpeed ** 2
        - relativePinVelocity.lengthSq()
    ) / outputVelocityCoefficient;
    const outputPinAcceleration = outputTangent.clone().multiplyScalar(
      outputPinRadius * outputAngularAcceleration,
    ).addScaledVector(
      outputRadial,
      -outputPinRadius * outputAngularSpeed ** 2,
    );
    const relativePinAcceleration = outputPinAcceleration.clone()
      .sub(inputPinAcceleration);

    const bandDisplacement = bandPitchRadius * (outputAngle - outputCenterAngle);
    const {angle: cradleAngle, width, left, right} = solveRocker(bandDisplacement);
    const rate = bandPitchRadius * outputAngularSpeed;
    const accel = bandPitchRadius * outputAngularAcceleration;
    const speed = solvePair(left, right, rate, -rate);
    const leftCurvature = left.curvature(speed.angle, speed.width);
    const rightCurvature = right.curvature(speed.angle, speed.width);
    const acceleration = solvePair(left, right, accel - leftCurvature, -accel - rightCurvature);
    const cradleAngularSpeed = speed.angle, cradleAngularAcceleration = acceleration.angle;
    const cradleCenter = new THREE.Vector3(
      -rockerRollRadius * cradleAngle,
      cradleCenterY,
      0,
    );
    const cradleCenterVelocity = new THREE.Vector3(
      -rockerRollRadius * cradleAngularSpeed,
      0,
      0,
    );
    const cradleCenterAcceleration = new THREE.Vector3(
      -rockerRollRadius * cradleAngularAcceleration,
      0,
      0,
    );
    const contact = (x, y) => new THREE.Vector3(x + outputCenter.x, y + outputCenter.y, bandZ);
    const leftBandAnchor = contact(left.x, left.y);
    const rightBandAnchor = contact(right.x, right.y);
    const leftBandTangent = contact(left.nx * bandPitchRadius, left.ny * bandPitchRadius);
    const rightBandTangent = contact(right.nx * bandPitchRadius, right.ny * bandPitchRadius);
    return {
      postHalfSpan: width,
      bandCLength: left.length,
      bandDLength: right.length,
      antagonisticTakeUpSum: left.length + right.length - 2 * neutral.length,
      bandAccelerationConstraintResidual: Math.max(
        Math.abs(left.dq * acceleration.angle + left.dw * acceleration.width + leftCurvature - accel),
        Math.abs(right.dq * acceleration.angle + right.dw * acceleration.width + rightCurvature + accel),
      ),
      bandCDrumTakeUp: bandDisplacement,
      bandDDrumTakeUp: -bandDisplacement,
      bandDisplacement,
      bandNoSlipResidual: Math.max(
        Math.abs(left.dq * speed.angle + left.dw * speed.width - rate),
        Math.abs(right.dq * speed.angle + right.dw * speed.width + rate),
      ),
      connectingRodAccelerationConstraintResidual:
        relativePinVelocity.lengthSq()
          + connectingRodVector.dot(relativePinAcceleration),
      connectingRodLengthResidual:
        connectingRodVector.length() - connectingRodLength,
      connectingRodVector,
      connectingRodVelocityConstraintResidual:
        connectingRodVector.dot(relativePinVelocity),
      cradleAngle,
      cradleAngularAcceleration,
      cradleAngularSpeed,
      cradleCenter,
      cradleCenterAcceleration,
      cradleCenterVelocity,
      cradleRollingAccelerationResidual:
        cradleCenterAcceleration.x
          + rockerRollRadius * cradleAngularAcceleration,
      cradleRollingSpeedResidual:
        cradleCenterVelocity.x
          + rockerRollRadius * cradleAngularSpeed,
      inputAcceleration,
      inputAngle,
      inputPin,
      inputPinAcceleration,
      inputPinVelocity,
      inputSpeed,
      leftBandAnchor,
      leftBandTangent,
      outputAngle,
      outputAngularAcceleration,
      outputAngularSpeed,
      outputPin,
      outputPinAcceleration,
      outputPinVelocity,
      relativePinAcceleration,
      relativePinVelocity,
      rightBandAnchor,
      rightBandTangent,
    };
  };

  const stateAtTime = (time) => {
    const cycleTime = THREE.MathUtils.euclideanModulo(time, cycleDuration);
    return {
      ...stateAtInputAngle(
        sourceInputAngle + inputAngularSpeed * cycleTime,
      ),
      cycleTime,
      phase: cycleTime / cycleDuration,
    };
  };

  const geometry = {
    bandPitchRadius,
    bandZ,
    connectingRodLength,
    cradleAngularAmplitude,
    neutralBandLength: neutral.length,
    unloadedHalfSpan,
    cradleCenterY,
    cycleDuration,
    groundPivotDistance,
    groundY,
    innerDeadCenterInputAngle,
    inputAngularSpeed,
    inputCenter: inputCenter.clone(),
    inputCrankRadius,
    leftPostLocal: leftPostLocal.clone(),
    outputAngularStroke,
    outputCenter: outputCenter.clone(),
    outputCenterAngle,
    outputMaximumAngle,
    outputMinimumAngle,
    outputPinRadius,
    outputWheelRadius,
    rightPostLocal: rightPostLocal.clone(),
    rockerRollRadius,
    sourceInputAngle,
  };

  const groundMaterial = matte(PALETTE.ink, {
    metalness: 0.16,
    roughness: 0.62,
  });
  const frameMaterial = matte(PALETTE.frame, {
    metalness: 0.22,
    roughness: 0.54,
  });
  const cradleMaterial = matte(PALETTE.driven, {
    metalness: 0.15,
    roughness: 0.55,
  });
  const rodMaterial = matte(PALETTE.accent, {
    metalness: 0.22,
    roughness: 0.46,
  });
  const bandMaterial = matte(PALETTE.rope, {
    metalness: 0.08,
    roughness: 0.63,
  });
  // Brown draws the crank pins as small ringed circles and the band ends as
  // small caps on the post heads: no white index dots.
  const pinMaterial = matte(PALETTE.ink, { metalness: 0.28, roughness: 0.44 });

  // Brown's floor is a hatched ground line: notation for the solid floor.
  // Model the floor itself as a plain ground block under the rocking cradle E.
  const groundDepth = 0.24;
  const ground = groundBlock(6.8, groundDepth, rockerDepth + .22,
    { name: 'fixed-floor-beneath-rocking-cradle-E' });
  ground.position.set(0, groundY - groundDepth / 2, rockerZ);
  ground.userData.role = 'fixed-floor-beneath-rocking-cradle-E';
  root.add(ground);

  // Brown draws no support for the fixed A and B axes. As in the gear
  // family they end as plain stubs just behind the discs; the p57 rear mast
  // down to the floor showed below A and is not built (p62 support policy).
  const fixedAxleFrame = new THREE.Group();
  fixedAxleFrame.userData.role =
    'fixed-rear-frame-carrying-A-and-B-axes';
  // Each stub meets the back face of its plain wheel (its journal is not
  // shown), so the wheel faces stay plain as Brown draws them.
  const axleBack = rockerFront - .125;
  for (const [center, wheelWidth] of [[inputCenter, inputWidth], [outputCenter, outputWidth]]) {
    const axleFront = center.z - wheelWidth / 2 - .002;
    const axle = cylinderAlongZ(.11,axleFront-axleBack,groundMaterial,28);
    axle.position.copy(center);
    axle.position.z = (axleFront+axleBack)/2;
    axle.userData.role = center === inputCenter
      ? 'fixed-axis-of-continuously-rotating-wheel-A'
      : 'fixed-axis-of-oscillating-wheel-B';
    fixedAxleFrame.add(axle);
  }
  root.add(fixedAxleFrame);

  // Brown draws A and B as plain wheels, each carrying only the crank pin
  // on which the connecting rod rides: no hub, crank arm or face marks.
  const rodDepth = .12;
  const rodPlaneZ = bandZ + outputWidth / 2 + .018 + rodDepth / 2;
  const pinOuterZ = rodPlaneZ + rodDepth / 2 + .025;
  const plainWheel = (color, radius, width, role) => {
    const wheel = makePulley({ color, grooves: 0, radius, spokes: 0, width,
      rotationIndicator: false });
    wheel.userData.hub.removeFromParent();
    wheel.userData.role = role;
    return wheel;
  };
  const crankPin = (wheel, radius, width, role) => {
    const faceZ = width / 2, outerZ = pinOuterZ - wheel.position.z;
    const pin = new THREE.Mesh(
      new THREE.CylinderGeometry(.07,.07,outerZ-faceZ,32),
      pinMaterial,
    );
    pin.rotation.x=Math.PI/2;
    pin.position.set(radius, 0, (faceZ+outerZ)/2);
    pin.userData.role = role;
    wheel.userData.rotor.add(pin);
    return pin;
  };
  const inputWheelA = plainWheel(PALETTE.driver, 0.59, inputWidth,
    'continuously-rotating-crank-wheel-A');
  inputWheelA.position.copy(inputCenter);
  const inputPinMarker = crankPin(inputWheelA, inputCrankRadius, inputWidth,
    'crank-pin-of-wheel-A');
  root.add(inputWheelA);

  // Pass 101: light grey (muted), not rocker E's blue, which it fills the
  // frame against; the yellow rod and brown band still read over it.
  const outputWheelB = plainWheel(PALETTE.muted, outputWheelRadius, outputWidth,
    'larger-fixed-axis-oscillating-wheel-B');
  outputWheelB.position.copy(outputCenter);
  const outputPinMarker = crankPin(outputWheelB, outputPinRadius, outputWidth,
    'oscillating-pin-of-wheel-B');
  root.add(outputWheelB);

  const {rod:connectingRod,body:connectingRodBody,startAnchor:rodStart,endAnchor:rodEnd}=makeBoredLinkRod({
    bodyMaterial:rodMaterial,depth:rodDepth,length:connectingRodLength,planeZ:0,
    width:.15,boreRadius:.074,role:'constant-length-link-from-A-to-B',
  });
  connectingRod.userData.setEndpoints=(a,b)=>{
    connectingRod.position.copy(a);
    connectingRod.rotation.z=Math.atan2(b.y-a.y,b.x-a.x);
  };
  root.add(connectingRod);

  const cradleE = new THREE.Group();
  cradleE.userData.role = 'rolling-self-rocking-cradle-E';
  // Brown draws rocker E as one solid circular segment: a flat top (the
  // bed the standards stand on) over a rolling arc of the roll radius. It is
  // one extruded outline, behind wheel A.
  const rockerTopY = -2.66;
  const rockerHalfChord = Math.sqrt(rockerRollRadius ** 2 - rockerTopY ** 2);
  const rockerShape = new THREE.Shape();
  rockerShape.moveTo(-rockerHalfChord, rockerTopY);
  rockerShape.absarc(0, 0, rockerRollRadius,
    Math.atan2(rockerTopY, -rockerHalfChord), Math.atan2(rockerTopY, rockerHalfChord), false);
  rockerShape.closePath();
  const rockerShoe = new THREE.Mesh(
    new THREE.ExtrudeGeometry(rockerShape, { depth: rockerDepth, bevelEnabled: false, curveSegments: 96 })
      .translate(0, 0, rockerZ - rockerDepth / 2),
    cradleMaterial,
  );
  rockerShoe.userData.role = 'solid-circular-segment-rocker-E';
  cradleE.add(rockerShoe);
  // The segment's flat top is the cradle's bed.
  const cradleBed = rockerShoe;
  const postDepth = .18, postBack = rockerFront - .02 - postDepth;
  const setPostSpans = [];
  const anchorBack = postBack - .01, anchorFront = bandZ + .056;
  for (const side of [-1, 1]) {
    // Each standard is one flat extrusion: a straight post whose inner
    // edge sweeps into E's bed on a fillet, as Brown's U-shaped standards do.
    const postHalf = 0.1, filletRadius = 0.42, postTop = postHeight, bedY = rockerTopY;
    const inner = side * (unloadedHalfSpan - postHalf), outer = side * (unloadedHalfSpan + postHalf);
    const postShape = new THREE.Shape();
    postShape.moveTo(outer, bedY - 0.04);
    postShape.lineTo(inner - side * filletRadius, bedY - 0.04);
    postShape.lineTo(inner - side * filletRadius, bedY);
    postShape.absarc(inner - side * filletRadius, bedY + filletRadius, filletRadius,
      -Math.PI / 2, side < 0 ? Math.PI : 0, side < 0);
    const flexBase = bedY + filletRadius;
    const heightAt = i => THREE.MathUtils.lerp(flexBase, postTop, i / 8);
    for (let i = 1; i <= 8; i++) postShape.lineTo(inner, heightAt(i));
    for (let i = 8; i >= 0; i--) postShape.lineTo(outer, heightAt(i));
    postShape.closePath();
    const standard = new THREE.Mesh(
      new THREE.ExtrudeGeometry(postShape, { depth: postDepth, bevelEnabled: false, curveSegments: 24 })
        .translate(0, 0, postBack),
      cradleMaterial,
    );
    standard.userData.role = side < 0
      ? 'left-band-standard-attached-to-rocker-E'
      : 'right-band-standard-attached-to-rocker-E';
    cradleE.add(standard);
    const anchor = cylinderAlongZ(postRadius, anchorFront - anchorBack, cradleMaterial, 24);
    anchor.position.set(side * postHalfSpan, postTop, (anchorFront + anchorBack) / 2);
    anchor.userData.role = side < 0
      ? 'attachment-of-flexible-band-C-to-E'
      : 'attachment-of-flexible-band-D-to-E';
    cradleE.add(anchor);
    // Standard cantilever deflection under a tip load, normalised to the
    // solved tip displacement. The fillet stays fixed to the shoe.
    const pos = standard.geometry.attributes.position;
    const rest = pos.clone();
    const weights = Array.from({length: pos.count}, (_, i) => {
      const t = Math.max(0, (rest.getY(i) - flexBase) / (postTop - flexBase));
      return side * t * t * (3 - t) / 2;
    });
    setPostSpans.push(width => {
      anchor.position.x = side * width;
      for (let i = 0; i < pos.count; i++) {
        pos.setX(i, rest.getX(i) + weights[i] * (width - unloadedHalfSpan));
      }
      pos.needsUpdate = true;
      standard.geometry.computeVertexNormals();
      standard.geometry.computeBoundingBox();
      standard.geometry.computeBoundingSphere();
    });
  }
  const cradleLoad = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, 0.42, rockerDepth - .04),
    cradleMaterial,
  );
  cradleLoad.position.set(0, -2.50, rockerZ);
  cradleLoad.userData.role = 'representative-cradle-body-on-rocker-E';
  cradleE.add(cradleLoad);
  root.add(cradleE);

  const flexibleBandC = makeBand(bandMaterial, 'flexible-band-C-left-limb-over-wheel-B');
  const flexibleBandD = makeBand(bandMaterial, 'flexible-band-D-right-limb-over-wheel-B');
  root.add(flexibleBandC, flexibleBandD);

  const update = (time) => {
    const state = stateAtTime(time);
    setSpin(inputWheelA, state.inputAngle);
    setSpin(outputWheelB, state.outputAngle);
    connectingRod.userData.setEndpoints(
      state.inputPin.clone().setZ(rodPlaneZ),
      state.outputPin.clone().setZ(rodPlaneZ),
    );
    cradleE.position.copy(state.cradleCenter);
    cradleE.rotation.z = state.cradleAngle;
    for (const setSpan of setPostSpans) setSpan(state.postHalfSpan);
    flexibleBandC.userData.setRoute(outputCenter, state.leftBandAnchor, state.leftBandTangent, true, 0);
    // Continue the three-strand twist across the crown. As the limbs exchange
    // length, the material stays fixed at both attachments.
    flexibleBandD.userData.setRoute(outputCenter, state.rightBandAnchor, state.rightBandTangent,
      false, -flexibleBandC.userData.length);
  };

  const sourceState = stateAtTime(0);
  root.userData = {
    animationTiming: {
      authoredCyclePeriod: cycleDuration,
      targetCycleDuration: 4,
    },
    archetype:
      'continuous-crank-four-bar-oscillating-drum-antagonistic-band-driven-rolling-cradle',
    blocks: {
      connectingRod, connectingRodBody, rodStart, rodEnd,
      cradleBed,
      cradleE,
      fixedAxleFrame,
      flexibleBandC,
      flexibleBandD,
      ground, cradleLoad,
      inputPinMarker,
      inputWheelA,
      outputPinMarker,
      outputWheelB,
      rockerShoe,
    },
    reconstructionNote:
      'The shoe rolls without slipping. The two tall posts flex slightly to keep the bands taut as wheel B takes up one side and pays out the other. The amount of flex is inferred from the geometry. Forces and friction are omitted.',
    degreesOfFreedom: {
      cradleAngleIndependent: false,
      independentPrescribedInputs: 1,
      operatingDegreesOfFreedom: 1,
      outputWheelAngleIndependent: false,
      storedBandElasticStates: 0,
    },
    dynamics: {
      bandElasticityBacklashBearingFrictionInertiaAndLoadsModeled: false,
      finiteBandLengthClosureValidated: true,
      bandApproximation: 'Both tangent lengths close at the drum pitch radius. The two standards flex equally. Their stiffness, preload and the forces maintaining drum contact are not solved.',
      sourceSpecifiesAbsoluteDimensionsMaterialsLoadsOrForces: false,
    },
    fidelity: 'authored',
    geometry,
    mechanism:
      'Continuously rotating crank wheel A drives an eccentric pin on the larger fixed-axis wheel B through one constant-length four-bar link, so B oscillates. The two simultaneously present source-required flexible bands C and D exchange equal take-up at B and impose the ideal no-slip rocking displacement of cradle E. E rolls on its circular shoe without slipping on the floor.',
    motion: {
      cradleAngularStroke: cradleAngularAmplitude * 2,
      cycleDuration,
      inputAngularSpeed,
      outputAngularStroke,
    },
    sourceAnimation: {
      available: true,
      independentlyReconstructed: true,
      officialCanvasCyclePeriod: 4,
      officialCanvasCyclesPerMinute: 15,
      officialCanvasModelPresent: true,
      reason:
        'The official Movement 419 page embeds a six-part Canvas construction showing fixed-axis A and B, their crank link, a single routed band graphic with C/D limbs, and a rolling cradle E. It was inspected for topology and relative proportions only.',
      sourcePrescribedAbsoluteTiming: false,
    },
    sourcePose: {
      cradleAngle: sourceState.cradleAngle,
      inputAngle: sourceState.inputAngle,
      outputAngle: sourceState.outputAngle,
    },
    sourceReference: {
      brownPlate419: {
        cradleEApproximateBoundsPixels: [75, 38, 441, 477],
        imageHeight: 525,
        imageWidth: 525,
        inputWheelAApproximateCenterPixels: [254, 352],
        measurementUncertaintyPixels: 12,
        outputWheelBApproximateCenterPixels: [260, 167],
      },
      constructionEvidence: {
        explicitInBrownDescription: [
          'A revolves continuously',
          'A is connected to the greater-radius wheel B',
          'B receives oscillating motion',
          'B carries two flexible bands C and D',
          'each band connects to a standard attached to rocker E',
          'the mechanism is used for self-rocking cradles',
        ],
        engravingEvidence:
          'Brown’s plate shows small lower crank wheel A linked to an eccentric pin on larger upper wheel B, two opposed flexible limbs passing over B to tall standards, and those standards rigidly joined to curved rocker E.',
        officialCanvasEvidence:
          'The official embedded construction uses relative radii 2.5 for A and 5 for B, crank radii 1.5 and 4, pivot spacing 9, a roughly 8.35 connecting rod, a 15-radius rocker shoe, and approximately six degrees of cradle swing on either side.',
        reconstructionDisclosure:
          'Brown gives no dimensions, exact link branch, band attachment law, rocker radius, elasticity, loads, friction, or timing. This model preserves the official relative four-bar proportions in a clean exact dead-center construction, equates C/D length changes to the no-slip rim travel and permits small equal deflections of the standards. The twist follows the cord without animated belt beads.',
      },
      officialPage: movement.sourceUrl,
      plate: 'Brown 1868, Movement 419',
    },
    stateAtInputAngle,
    stateAtTime,
    transmission: {
      cradleRollingConstraint:
        'cradleCenterX=-rockerRollRadius*cradleAngle',
      fourBarConstraint:
        '|outputPin-inputPin|=connectingRodLength',
      opposedBandTakeUp:
        'bandCDrumTakeUp=-bandDDrumTakeUp',
      outputToCradleNoSlip:
        'd(lengthC)=-d(lengthD)=bandPitchRadius*d(outputAngle)',
    },
    update,
  };
  root.userData.cameraFitBounds = new THREE.Box3(
    new THREE.Vector3(-3.35, -2.84, -1.05),
    new THREE.Vector3(3.35, 3.03, 1.15),
  );
  root.userData.cameraDistanceScale = 1.02;
  root.userData.cameraDirection = new THREE.Vector3(1.1, .6, 14);
  root.userData.groundFloorY = groundY - groundDepth - 0.01;
  markShadows(root);
  ground.receiveShadow = true;
  fitPistonGuide(root, update, cycleDuration);
  return {
    cameraDirection: root.userData.cameraDirection,
    root,
    update,
  };
}

export function createAuthoredSelfRockingCradleMovement(movement) {
  if (movement.id !== 419) return null;
  return selfRockingCradle(movement);
}

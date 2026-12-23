import * as THREE from 'three';
import {WaterStream,collectWaterStreams,guidedPath,ballisticPath,joinPaths,solveBallisticSpeed} from './water-stream.js';
import {poly,circle,plate,turned,disk,polygonClipping} from './finite-plate-geometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {makeCellWaterGeometry,updateClippedCell} from './clipped-fluid-cell.js';
import {waterVolumeMaterial} from './water-volume.js';
import {
  PALETTE,
  markShadows,
  matte,
} from './primitives.js';

const FULL_TURN = Math.PI * 2;

function cylinderAlongZ(radius, length, material, segments = 32) {
  const cylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, length, segments),
    material,
  );
  cylinder.rotation.x = Math.PI / 2;
  return cylinder;
}

function beamBetween(start, end, width, depth, material) {
  const delta = end.clone().sub(start);
  const beam = new THREE.Mesh(
    new THREE.BoxGeometry(delta.length(), width, depth),
    material,
  );
  beam.position.copy(start).add(end).multiplyScalar(0.5);
  beam.rotation.z = Math.atan2(delta.y, delta.x);
  return beam;
}

function smoothStep5(value) {
  const clamped = THREE.MathUtils.clamp(value, 0, 1);
  return clamped ** 3 * (clamped * (clamped * 6 - 15) + 10);
}

function smoothStep5First(value) {
  const clamped = THREE.MathUtils.clamp(value, 0, 1);
  if (clamped === 0 || clamped === 1) return 0;
  return 30 * clamped ** 2 * (clamped - 1) ** 2;
}

function smoothStep5Second(value) {
  const clamped = THREE.MathUtils.clamp(value, 0, 1);
  if (clamped === 0 || clamped === 1) return 0;
  return 60 * clamped * (2 * clamped ** 2 - 3 * clamped + 1);
}

function segmentKinematics(
  phase,
  startPhase,
  endPhase,
  startValue,
  endValue,
) {
  if (phase <= startPhase) {
    return { first: 0, second: 0, value: startValue };
  }
  if (phase >= endPhase) {
    return { first: 0, second: 0, value: endValue };
  }
  const duration = endPhase - startPhase;
  const progress = (phase - startPhase) / duration;
  const delta = endValue - startValue;
  return {
    first: delta * smoothStep5First(progress) / duration,
    second: delta * smoothStep5Second(progress) / duration ** 2,
    value: startValue + delta * smoothStep5(progress),
  };
}

function transformLocalPoint(localPoint, pivot, angle) {
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  return new THREE.Vector3(
    pivot.x + localPoint.x * cosine - localPoint.y * sine,
    pivot.y + localPoint.x * sine + localPoint.y * cosine,
    localPoint.z,
  );
}

function tippingWaterMeter(movement) {
  const root = new THREE.Group();
  const cycleDuration = 6;
  const inputAngularSpeed = FULL_TURN / cycleDuration;
  // Pass 90: Brown's pin passes through the trough's sides low on their
  // height, carried on the round tops of two standards outside them; the
  // trough keeps its place (the pivot rose 0.59 and the trough's local
  // floor fell by the same).
  const pivot = new THREE.Vector3(0, 0.93, 0);
  const maximumTiltAngle = THREE.MathUtils.degToRad(14);
  const troughHalfLength = 2.34;
  const troughWidth = 1.46;
  const floorLocalY = -0.28;
  const floorThickness = 0.16;
  const floorTopLocalY = floorLocalY + floorThickness / 2;
  const sideWallHeight = 0.72;
  const sideWallThickness = 0.12;
  const pinRadius = 0.10;
  const pinBore = 0.104;
  const dividerHeight = 1.15;
  const dividerTopLocalY = floorTopLocalY + dividerHeight;
  const compartmentWaterCenterX = 1.12;
  const maximumWaterDepth = 0.43;
  const compartmentCapacity = 0.004;
  const fullWaterMass = 1.40;
  const gravity = 9.81;
  const rightFillEndPhase = 0.38;
  const rightTipEndPhase = 0.50;
  const leftFillEndPhase = 0.88;
  const leftTipEndPhase = 1;
  const tippingPhaseDuration = rightTipEndPhase - rightFillEndPhase;
  const inletFlowRate = compartmentCapacity
    / (cycleDuration * rightFillEndPhase);
  const groundY = -2.05;
  const streamX = pivot.x;
  const streamOutletY = 2.72;
  const streamBottomY = 1.08;
  const drainFlowDerivativeMaximum = 1.875;
  const leftWaterCenterLocal = new THREE.Vector3(
    -compartmentWaterCenterX,
    floorTopLocalY,
    0,
  );
  const rightWaterCenterLocal = new THREE.Vector3(
    compartmentWaterCenterX,
    floorTopLocalY,
    0,
  );
  const dividerTopLocal = new THREE.Vector3(0, dividerTopLocalY, 0);
  const leftOutletLocal = new THREE.Vector3(
    -troughHalfLength,
    floorTopLocalY + 0.04,
    0,
  );
  const rightOutletLocal = new THREE.Vector3(
    troughHalfLength,
    floorTopLocalY + 0.04,
    0,
  );

  const troughAngleKinematicsAtPhase = (phaseValue) => {
    const phase = THREE.MathUtils.euclideanModulo(phaseValue, 1);
    if (phase < rightFillEndPhase) {
      return { first: 0, second: 0, value: maximumTiltAngle };
    }
    if (phase < rightTipEndPhase) {
      return segmentKinematics(
        phase,
        rightFillEndPhase,
        rightTipEndPhase,
        maximumTiltAngle,
        -maximumTiltAngle,
      );
    }
    if (phase < leftFillEndPhase) {
      return { first: 0, second: 0, value: -maximumTiltAngle };
    }
    return segmentKinematics(
      phase,
      leftFillEndPhase,
      leftTipEndPhase,
      -maximumTiltAngle,
      maximumTiltAngle,
    );
  };

  const waterStateAtPhase = (phaseValue) => {
    const phase = THREE.MathUtils.euclideanModulo(phaseValue, 1);
    if (phase < rightFillEndPhase) {
      return {
        leftDrainFlow: 0,
        leftFill: 0,
        mode: 'right-compartment-filling-on-left-stop',
        rightDrainFlow: 0,
        rightFill: phase / rightFillEndPhase,
        stopContact: 'left',
      };
    }
    if (phase < rightTipEndPhase) {
      const progress = (phase - rightFillEndPhase)
        / tippingPhaseDuration;
      return {
        leftDrainFlow: 0,
        leftFill: 0,
        mode: 'right-compartment-descending-and-emptying',
        rightDrainFlow:
          smoothStep5First(progress) / drainFlowDerivativeMaximum,
        rightFill: 1 - smoothStep5(progress),
        stopContact: 'none',
      };
    }
    if (phase < leftFillEndPhase) {
      return {
        leftDrainFlow: 0,
        leftFill: (phase - rightTipEndPhase)
          / (leftFillEndPhase - rightTipEndPhase),
        mode: 'left-compartment-filling-on-right-stop',
        rightDrainFlow: 0,
        rightFill: 0,
        stopContact: 'right',
      };
    }
    const progress = (phase - leftFillEndPhase)
      / (leftTipEndPhase - leftFillEndPhase);
    return {
      leftDrainFlow:
        smoothStep5First(progress) / drainFlowDerivativeMaximum,
      leftFill: 1 - smoothStep5(progress),
      mode: 'left-compartment-descending-and-emptying',
      rightDrainFlow: 0,
      rightFill: 0,
      stopContact: 'none',
    };
  };

  const stateAtInputAngle = (
    inputAngle,
    inputSpeed = inputAngularSpeed,
    inputAcceleration = 0,
  ) => {
    const phase = THREE.MathUtils.euclideanModulo(
      inputAngle / FULL_TURN,
      1,
    );
    const phaseSpeed = inputSpeed / FULL_TURN;
    const phaseAcceleration = inputAcceleration / FULL_TURN;
    const angleKinematics = troughAngleKinematicsAtPhase(phase);
    const waterState = waterStateAtPhase(phase);
    const troughAngle = angleKinematics.value;
    const troughAngularSpeed = angleKinematics.first * phaseSpeed;
    const troughAngularAcceleration = angleKinematics.second
      * phaseSpeed ** 2
      + angleKinematics.first * phaseAcceleration;
    const leftWaterCenter = transformLocalPoint(
      leftWaterCenterLocal,
      pivot,
      troughAngle,
    );
    const rightWaterCenter = transformLocalPoint(
      rightWaterCenterLocal,
      pivot,
      troughAngle,
    );
    const leftWaterMass = fullWaterMass * waterState.leftFill;
    const rightWaterMass = fullWaterMass * waterState.rightFill;
    const waterTorqueAboutPivot = -gravity * (
      leftWaterMass * (leftWaterCenter.x - pivot.x)
      + rightWaterMass * (rightWaterCenter.x - pivot.x)
    );
    const dividerTop = transformLocalPoint(
      dividerTopLocal,
      pivot,
      troughAngle,
    );
    const streamOffsetFromDivider = streamX - dividerTop.x;
    let streamTargetSide = 'divider-transition';
    if (streamOffsetFromDivider > 1e-12) streamTargetSide = 'right';
    if (streamOffsetFromDivider < -1e-12) streamTargetSide = 'left';
    return {
      ...waterState,
      dividerTop,
      inputAcceleration,
      inputAngle,
      inputSpeed,
      inletFlowRate,
      leftOutletPoint: transformLocalPoint(
        leftOutletLocal,
        pivot,
        troughAngle,
      ),
      leftWaterCenter,
      leftWaterMass,
      storedWaterVolume:
        compartmentCapacity * (waterState.leftFill + waterState.rightFill),
      phase,
      phaseAcceleration,
      phaseSpeed,
      rightOutletPoint: transformLocalPoint(
        rightOutletLocal,
        pivot,
        troughAngle,
      ),
      rightWaterCenter,
      rightWaterMass,
      streamOffsetFromDivider,
      streamTargetSide,
      troughAngle,
      troughAngularAcceleration,
      troughAngularSpeed,
      waterTorqueAboutPivot,
    };
  };

  const stateAtTime = (time) => {
    const cycleTime = THREE.MathUtils.euclideanModulo(time, cycleDuration);
    return {
      ...stateAtInputAngle(inputAngularSpeed * cycleTime),
      cycleTime,
    };
  };

  const frameMaterial = matte(PALETTE.frame, {
    metalness: 0.20,
    roughness: 0.58,
  });
  const darkMaterial = matte(PALETTE.ink, {
    metalness: 0.32,
    roughness: 0.44,
  });
  const troughMaterial = matte(PALETTE.driver, {
    metalness: 0.13,
    roughness: 0.50,
  });
  const waterMaterial = matte(PALETTE.fluid, {
    opacity: 0.5,
    roughness: 0.29,
    side: THREE.DoubleSide,
    transparent: true,
  });
  const paleWaterMaterial = matte(0x8ad9e4, {
    opacity: 0.64,
    roughness: 0.25,
    transparent: true,
  });
  const whiteMaterial = matte(PALETTE.white, { roughness: 0.42 });

  const trough = new THREE.Group();
  trough.position.copy(pivot);
  trough.userData.role =
    'one-rigid-trough-rocking-about-one-fixed-transverse-axis';
  root.add(trough);

  const makeCompartment = (side) => {
    const sign = side === 'left' ? -1 : 1;
    const compartment = new THREE.Group();
    compartment.position.x = sign * troughHalfLength / 2;
    compartment.userData.role =
      `${side}-equal-half-of-transversely-divided-trough`;
    compartment.userData.capacity = compartmentCapacity;
    trough.add(compartment);

    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(
        troughHalfLength,
        floorThickness,
        troughWidth,
      ),
      troughMaterial,
    );
    floor.position.y = floorLocalY;
    floor.userData.role = `${side}-compartment-floor`;
    compartment.add(floor);
    const sideWalls = [-1, 1].map((zSign) => {
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(
          troughHalfLength,
          sideWallHeight,
          sideWallThickness,
        ),
        troughMaterial,
      );
      // Brown's compartments are wedges: each side wall rises from its
      // outer end to a peak at the central divider.
      const inner = -sign * troughHalfLength / 2, outer = sign * troughHalfLength / 2;
      wall.geometry.dispose();
      const profile = [
        [outer, floorTopLocalY], [inner, floorTopLocalY],
        [inner, floorTopLocalY + dividerHeight], [outer, floorTopLocalY + sideWallHeight],
      ];
      // Bored (0.104) round the pin at the pivot, which lies on the inner edge.
      wall.geometry = plate(polygonClipping.difference(poly(sign > 0 ? profile.reverse() : profile), poly(circle([inner, 0], pinBore, 96))), -sideWallThickness / 2, sideWallThickness / 2);
      wall.position.set(
        0,
        0,
        zSign * (troughWidth - sideWallThickness) / 2,
      );
      wall.userData.role =
        `${side}-compartment-${zSign < 0 ? 'rear' : 'front'}-side-wall`;
      compartment.add(wall);
      return wall;
    });
    return { compartment, floor, sideWalls };
  };

  const leftHalf = makeCompartment('left');
  const rightHalf = makeCompartment('right');
  const centralDivider = new THREE.Mesh(
    new THREE.BoxGeometry(
      sideWallThickness,
      dividerHeight,
      troughWidth - sideWallThickness,
    ),
    troughMaterial,
  );
  centralDivider.position.y = floorTopLocalY + dividerHeight / 2;
  centralDivider.userData.role =
    'single-transverse-divider-forming-two-equal-compartments';
  trough.add(centralDivider);

  // The water standing in each half is the shared translucent water body
  // (clear, glossy, drawn after the trough so its walls show through).
  // Orange (the trough) is complementary to the water's blue: a thin tint
  // over it mixes to grey, so the standing water is a denser clear blue.
  const cellWaterMaterial = waterVolumeMaterial({color: 0x3aa6c8, opacity: 0.78});
  const leftWater = new THREE.Mesh(
    makeCellWaterGeometry(),
    cellWaterMaterial,
  );
  leftWater.renderOrder = 1;
  leftWater.userData.role =
    'left-variable-water-load-with-horizontal-free-surface';
  trough.add(leftWater);
  const rightWater = new THREE.Mesh(
    makeCellWaterGeometry(),
    cellWaterMaterial,
  );
  rightWater.renderOrder = 1;
  rightWater.userData.role =
    'right-variable-water-load-with-horizontal-free-surface';
  trough.add(rightWater);

  // The fixed pin: a stub through each standard's round top into the bore
  // in the trough's side wall (stopping short of the compartment inside),
  // with a head on the standard's outer face.
  const standardFace = [troughWidth / 2 + 0.02, troughWidth / 2 + 0.17];
  const pinStub = (sign) => {
    const inner = troughWidth / 2 - sideWallThickness + 0.065, outer = standardFace[1] + 0.025;
    return new THREE.CylinderGeometry(pinRadius, pinRadius, outer - inner, 48)
      .rotateX(Math.PI / 2).translate(0, 0, sign * (inner + outer) / 2).toNonIndexed();
  };
  const axle = new THREE.Mesh(mergeGeometries([pinStub(-1), pinStub(1)]), darkMaterial);
  axle.position.copy(pivot);
  axle.userData.role = 'single-fixed-transverse-trough-axis';
  root.add(axle);
  const bearingRings = [-1, 1].map((sign) => {
    const ring = new THREE.Mesh(disk(0.17, -0.025, 0.025, 96), frameMaterial);
    ring.position.set(pivot.x, pivot.y, sign * (standardFace[1] + 0.025));
    ring.userData.role = `fixed-${sign < 0 ? 'rear' : 'front'}-axis-pin-head`;
    root.add(ring);
    return ring;
  });

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(5.70, 0.25, 2.74),
    frameMaterial,
  );
  // Brown's base is one solid plank.
  base.geometry.dispose();
  base.geometry = plate(poly([[-2.85, -1.10], [2.85, -1.10], [2.85, 1.10], [-2.85, 1.10]]), -0.125, 0.125).rotateX(-Math.PI / 2);
  base.position.set(0, groundY + 0.125, 0);
  base.userData.role = 'fixed-water-meter-base';
  root.add(base);
  // Two flat standards outside the trough's faces, each one plate from the
  // plank to a round top concentric with the pin, braced both ways.
  const baseTop = groundY + 0.25;
  const standardHalfWidth = 0.25;
  const standardShape = polygonClipping.difference(
    polygonClipping.union(
      poly([[-standardHalfWidth, baseTop - 0.02], [standardHalfWidth, baseTop - 0.02], [standardHalfWidth, pivot.y], [-standardHalfWidth, pivot.y]]),
      poly(circle([0, pivot.y], standardHalfWidth, 128)),
    ),
    poly(circle([0, pivot.y], pinBore, 96)),
  );
  const supportPosts = [-1, 1].map((zSign) => {
    const post = new THREE.Mesh(
      plate(standardShape, zSign > 0 ? standardFace[0] : -standardFace[1], zSign > 0 ? standardFace[1] : -standardFace[0]),
      frameMaterial,
    );
    post.userData.role =
      `fixed-${zSign < 0 ? 'rear' : 'front'}-pivot-standard`;
    root.add(post);
    return post;
  });
  const braces = [];
  const braceZ = (standardFace[0] + standardFace[1]) / 2;
  for (const z of [-braceZ, braceZ]) {
    for (const x of [-1.55, 1.55]) {
      const brace = beamBetween(
        new THREE.Vector3(x, baseTop - 0.08, z),
        new THREE.Vector3(Math.sign(x) * (standardHalfWidth - 0.06), pivot.y - 1.05, z),
        0.14,
        0.12,
        frameMaterial,
      );
      brace.userData.role = 'fixed-diagonal-axis-frame-brace';
      root.add(brace);
      braces.push(brace);
    }
  }

  const lowFloorLocalY = floorLocalY - floorThickness / 2;
  const leftStopContact = transformLocalPoint(
    new THREE.Vector3(-2.02, lowFloorLocalY, 0),
    pivot,
    maximumTiltAngle,
  );
  const rightStopContact = transformLocalPoint(
    new THREE.Vector3(2.02, lowFloorLocalY, 0),
    pivot,
    -maximumTiltAngle,
  );
  const makeStop = (side, contact) => {
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.18, 0.64),
      darkMaterial,
    );
    const angle=side==='left'?maximumTiltAngle:-maximumTiltAngle;pad.rotation.z=angle;
    pad.position.set(contact.x+.09*Math.sin(angle),contact.y-.09*Math.cos(angle),0);
    pad.userData.role = `fixed-${side}-trough-travel-stop`;
    root.add(pad);
    return pad;
  };
  const leftStop = makeStop('left', leftStopContact);
  const rightStop = makeStop('right', rightStopContact);

  // Pass 72 (p72-c): long enough that its cut upper end lies beyond the
  // default crop on the page stage and on a 16:9 full-screen stage.
  const flumeLength = 6.8;
  const flumeAngle = 0.35;
  const flumeDirection = new THREE.Vector3(
    Math.cos(flumeAngle),
    Math.sin(flumeAngle),
    0,
  );
  // Leave room for the arc from the flume to the top of the divider.
  const flumeLipX = streamX + 0.60;
  const flumeOutlet = new THREE.Vector3(flumeLipX, streamOutletY, 0);
  const flumeCenter = flumeOutlet.clone().addScaledVector(
    flumeDirection,
    flumeLength / 2,
  );
  const flume = new THREE.Group();
  flume.position.copy(flumeCenter);
  flume.rotation.z = flumeAngle;
  flume.userData.role = 'fixed-flume-providing-continuous-fall';
  root.add(flume);
  const flumeBottom = new THREE.Mesh(
    new THREE.BoxGeometry(flumeLength, 0.08, 0.80),
    frameMaterial,
  );
  flumeBottom.userData.role = 'fixed-inlet-flume-bottom';
  flume.add(flumeBottom);
  const flumeRails = [-1, 1].map((sign) => {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(flumeLength, 0.26, 0.07),
      frameMaterial,
    );
    rail.position.set(0, 0.17, sign * 0.365);
    rail.userData.role = 'fixed-inlet-flume-side';
    flume.add(rail);
    return rail;
  });

  // Brown breaks the flume off beyond the plate's upper right. It carries
  // its water, a shallow sheet on the bottom that pours off the lower end
  // as the fall, and ends cleanly just beyond the default crop, also on a
  // 16:9 full-screen stage (the p56 post
  // and sill that held its upper end are not built; p62 support policy).
  const flumeWater = new THREE.Mesh(
    new THREE.BoxGeometry(flumeLength - 0.02, 0.06, 0.66),
    waterMaterial,
  );
  flumeWater.position.set(0.01, 0.07, 0);
  flumeWater.userData.role = 'water-running-down-the-inlet-flume';
  flume.add(flumeWater);

  // Pass 69 (p69-w1): the flume water and its fall are one continuous
  // stream: it runs down the flume floor, leaves the lip slowly and falls on
  // a projectile path past the swinging divider top into the raised half.
  flume.updateMatrix();
  const onFlumeFloor = (along) => new THREE.Vector3(along, 0.115, 0).applyMatrix4(flume.matrix);
  const lip = onFlumeFloor(-flumeLength / 2);
  const direction = flumeDirection.clone().negate();
  const lipSpeed = solveBallisticSpeed({
    origin: lip, direction, target: new THREE.Vector3(streamX, pivot.y + dividerTopLocalY, 0),
  });
  const velocity = direction.multiplyScalar(lipSpeed);
  const feed = guidedPath([onFlumeFloor(flumeLength / 2 - 0.05), lip], {speed: lipSpeed, samples: 24});
  const fallSamples = 36;
  const delivery = joinPaths(feed, ballisticPath({origin: lip, velocity, endY: 0, samples: fallSamples}));
  const fallingWater = new WaterStream(delivery, {
    width: .314, thickness: .069, widthAxis: new THREE.Vector3(0, 0, 1), widthExponent: .6,
    foam: {start: .95, amount: .35}, cyclePeriod: cycleDuration, streakRate: 1.2, opacity: .62,
  });
  // End the ballistic part where it first strikes a free surface, the
  // divider, or the floor. In particular the stream cannot run through
  // the divider when the trough rocks through level.
  const updateInlet = (angle, leftLevel, rightLevel) => {
    const c = Math.cos(angle), s = Math.sin(angle);
    const firstHit = (t) => {
      const x = lip.x + velocity.x * t - pivot.x;
      const y = lip.y + velocity.y * t - .5 * gravity * t * t - pivot.y;
      const u = x*c + y*s, v = y*c - x*s;
      const half = .069 * (lipSpeed / Math.hypot(velocity.x, velocity.y - gravity*t)) ** .4;
      return (Math.abs(u) <= sideWallThickness/2 + half && v <= dividerTopLocalY + half*.3) ||
        v <= floorTopLocalY + half*.3 || y <= (u < 0 ? leftLevel : rightLevel);
    };
    // Scan before refining: the falling sheet can cross both sides
    // of the divider, so a single bisection could miss the first hit.
    let t = 0;
    while (t < 1 && !firstHit(t)) t += .01;
    let lo = t - .01;
    for (let i = 0; i < 15; i++) {
      const mid = (lo + t) / 2;
      if (firstHit(mid)) t = mid;
      else lo = mid;
    }
    for (let i = 1; i <= fallSamples; i++) {
      const flight = t * i / fallSamples, k = feed.points.length - 1 + i;
      delivery.points[k].set(lip.x + velocity.x * flight,
        lip.y + velocity.y * flight - .5 * gravity * flight ** 2, 0);
      delivery.speeds[k] = Math.hypot(velocity.x, velocity.y - gravity * flight);
      delivery.times[k] = feed.times.at(-1) + flight;
    }
    fallingWater.setPath(delivery);
  };
  fallingWater.userData.role =
    'fixed-location-continuous-water-fall-over-moving-divider';
  root.add(fallingWater);
  flumeWater.visible = false; // the stream above carries the flume's water
  const streamMarkers = [];
  for (let index = 0; index < 8; index += 1) {
    const marker = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 14, 10),
      paleWaterMaterial,
    );
    marker.userData.role = `continuous-inlet-flow-marker-${index + 1}`;
    root.add(marker);
    streamMarkers.push(marker);
  }

  // Each emptying half pours from its open outer end as one stream whose
  // flow follows the drain rate; the pour is recomputed in place (no
  // allocation) as the trough swings, so it always falls under gravity.
  const spillSamples = 20;
  const makeSpill = (side) => {
    const path = {
      points: Array.from({length: spillSamples + 1}, () => new THREE.Vector3()),
      speeds: new Array(spillSamples + 1).fill(1),
      times: new Array(spillSamples + 1).fill(0),
    };
    const spill = new WaterStream(path, {
      width: 0.48, thickness: 0.065, widthAxis: new THREE.Vector3(0, 0, 1), widthExponent: 0.35,
      spread: {start: 0.55, width: 1.4, thickness: 2.2}, fadeOut: 0.3, cyclePeriod: cycleDuration,
      streakRate: 1.3, opacity: 0.46,
    });
    spill.userData.role = `${side}-outer-end-emptying-stream`;
    spill.spillPath = path;
    root.add(spill);
    return spill;
  };
  const leftSpill = makeSpill('left');
  const rightSpill = makeSpill('right');

  const innerX = .075, endX = troughHalfLength - .003, span = endX - innerX;
  const bottom = floorTopLocalY + .004;
  // Calibrate the full measure at the stop. Solve the triangular or
  // trapezoidal wetted section for the scheduled volume at each tilt.
  // A linear depth ramp used to create water as the trough tipped.
  const fullArea = maximumWaterDepth ** 2 / (2 * Math.sin(maximumTiltAngle) * Math.cos(maximumTiltAngle));
  const updateWater = (water, side, fill, angle) => {
    const c = Math.cos(angle), s = Math.sin(angle);
    const rise = span * Math.abs(s), mean = fill * fullArea * c / span;
    const depth = mean < rise/2 ? Math.sqrt(2 * rise * mean) : mean + rise/2;
    const min = side < 0 ? -endX : innerX, max = side < 0 ? -innerX : endX;
    const top = floorTopLocalY + sideWallHeight - .02;
    updateClippedCell(water, [[min, bottom], [max, bottom], [max, top], [min, top]],
      angle, depth / maximumWaterDepth, maximumWaterDepth, troughWidth - 2 * sideWallThickness - .02);
    water.visible = fill > .002;
    return bottom * c + Math.min(min * s, max * s) + depth;
  };

  const updateSpill = (spill, level, rate, side, angle) => {
    const c = Math.cos(angle), s = Math.sin(angle);
    const lipDepth = (level - side * endX * s) / c - bottom;
    // The prescribed drain starts while the end is still uphill. Wait
    // for the actual pool to reach it and fit the fall inside that depth.
    const flow = rate * THREE.MathUtils.smoothstep(lipDepth, 0, .045);
    spill.visible = flow > .002;
    if (!spill.visible) return;
    const height = Math.min(.065 * flow ** .65, .49 * lipDepth);
    const outlet = spill.spillPath.points[0];
    outlet.set(side * endX * c - (bottom + height) * s,
      pivot.y + side * endX * s + (bottom + height) * c, 0);
    spill.options.thickness = height / flow ** .65;
    const speed = 0.9;
    const vx = side * speed * Math.cos(angle), vy = speed * Math.sin(angle) * side;
    const g = 9.81, dropY = outlet.y - groundY;
    // The pour emerges from the lip as the flow starts (no full-length pop).
    const tEnd = Math.min(1, flow / 0.3) * (vy + Math.sqrt(vy * vy + 2 * g * dropY)) / g;
    const {points, speeds, times} = spill.spillPath;
    for (let i = 0; i <= spillSamples; i += 1) {
      const t = tEnd * i / spillSamples;
      points[i].set(outlet.x + vx * t, outlet.y + vy * t - 0.5 * g * t * t, 0);
      speeds[i] = Math.hypot(vx, vy - g * t);
      times[i] = t;
    }
    spill.flow = flow;
    spill.setPath(spill.spillPath);
  };

  const updateStreams = collectWaterStreams(root);
  const update = (time) => {
    const state = stateAtTime(time);
    trough.rotation.z = state.troughAngle;
    const leftLevel = updateWater(leftWater, -1, state.leftFill, state.troughAngle);
    const rightLevel = updateWater(rightWater, 1, state.rightFill, state.troughAngle);
    updateInlet(state.troughAngle, leftLevel, rightLevel);
    updateSpill(leftSpill, leftLevel, state.leftDrainFlow, -1, state.troughAngle);
    updateSpill(rightSpill, rightLevel, state.rightDrainFlow, 1, state.troughAngle);
    updateStreams(time);
    const flowPhase = THREE.MathUtils.euclideanModulo(time / 0.72, 1);
    for (let index = 0; index < streamMarkers.length; index += 1) {
      const progress = THREE.MathUtils.euclideanModulo(
        flowPhase + index / streamMarkers.length,
        1,
      );
      streamMarkers[index].position.set(
        streamX,
        streamOutletY
          + (streamBottomY - streamOutletY) * progress,
        0.18,
      );
      streamMarkers[index].scale.setScalar(
        Math.sqrt(Math.sin(Math.PI * progress)),
      );
    }
  };

  const sourceState = stateAtInputAngle(0);
  const geometry = {
    compartmentCapacity,
    compartmentWaterCenterX,
    cycleDuration,
    dividerHeight,
    dividerTopLocal: dividerTopLocal.clone(),
    floorLocalY,
    floorThickness,
    floorTopLocalY,
    fullWaterMass,
    gravity,
    groundY,
    inletFlowRate,
    leftFillEndPhase,
    leftStopContact: leftStopContact.clone(),
    leftTipEndPhase,
    maximumTiltAngle,
    maximumWaterDepth,
    pivot: pivot.clone(),
    rightFillEndPhase,
    rightStopContact: rightStopContact.clone(),
    rightTipEndPhase,
    sideWallHeight,
    streamBottomY,
    streamOutletY,
    streamX,
    tippingPhaseDuration,
    troughHalfLength,
    troughWidth,
  };

  root.userData = {
    animationTiming: {
      authoredCyclePeriod: cycleDuration,
      targetCycleDuration: cycleDuration,
    },
    archetype:
      'tipping-water-meter-with-equally-divided-pivoted-trough-alternately-filling-and-emptying',
    blocks: {
      axle,
      base,
      bearingRings,
      braces,
      centralDivider,
      fallingWater,
      flume,
      flumeBottom,
      flumeRails,
      leftCompartment: leftHalf.compartment,
      leftFloor: leftHalf.floor,
      leftSideWalls: leftHalf.sideWalls,
      leftSpill,
      leftStop,
      leftWater,
      rightCompartment: rightHalf.compartment,
      rightFloor: rightHalf.floor,
      rightSideWalls: rightHalf.sideWalls,
      rightSpill,
      rightStop,
      rightWater,
      streamMarkers,
      supportPosts,
      trough,
    },
    degreesOfFreedom: {
      compartmentFillsIndependent: false,
      dividerIndependent: false,
      independentPrescribedInputs: 1,
      operatingDegreesOfFreedom: 1,
      pivotTranslationIndependent: false,
      troughHalvesIndependent: false,
    },
    dynamics: {
      fluidImpactSplashViscosityFreeSurfaceSloshDryTroughInertiaBearingFrictionStopImpactAndThresholdInstabilityModeled:
        false,
      phaseSchedule:
        'The two constant-flow filling dwells and the two rapid quintic zero-velocity, zero-acceleration tipping strokes are an independently engineered explanatory schedule. The water load in the descending half is smoothly removed during each stroke; threshold and impact dynamics are not integrated.',
      waterSurfaceTreatment:
        'Each visible water load is counter-rotated inside the rigid trough so its free surface remains horizontal in world space while its center follows the rocking compartment.',
    },
    fidelity: 'authored',
    geometry,
    mechanism:
      'One rigid trough is divided transversely into two equal open-ended compartments and rocks about one fixed axis in the frame beneath it. At either travel stop the raised inner half lies under the continuous fall and fills. Its increasing off-center water load supplies torque toward that side; at the tipping threshold the loaded side descends, discharges through its outer end, and carries the opposite half beneath the same fixed stream. The opposite fill and tip repeats, so each half-cycle meters one equal compartment volume.',
    metering: {
      compartmentCapacity,
      equalVolumePerTip: compartmentCapacity,
      tipsPerCycle: 2,
      volumePerCycle: 2 * compartmentCapacity,
    },
    motion: {
      cycleDuration,
      inputAngularSpeed,
      motionType: 'alternating-fill-tip-empty-tip-back',
      troughAngleMaximum: maximumTiltAngle,
      troughAngleMinimum: -maximumTiltAngle,
      troughNetRevolutionsPerCycle: 0,
    },
    sourceAnimation: {
      available: false,
      officialCanvasModelPresent: false,
      officialPageMarksAnimationUnavailable: true,
      reason:
        'The official Movement 440 page supplies Brown’s static engraving and caption; its Animated control is unavailable and the page contains no Canvas mechanism or source timing.',
      sourcePrescribedAbsoluteTiming: false,
    },
    sourcePose: {
      leftFill: sourceState.leftFill,
      stopContact: sourceState.stopContact,
      rightFill: sourceState.rightFill,
      streamTargetSide: sourceState.streamTargetSide,
      troughAngle: sourceState.troughAngle,
    },
    sourceReference: {
      brownPlate440: {
        approximateCentralDividerPixels: [273, 264],
        approximateFrameBaseLeftPixels: [52, 500],
        approximateFrameBaseRightPixels: [405, 500],
        approximateIncomingStreamImpactPixels: [280, 244],
        approximateLeftDischargePixels: [17, 411],
        approximatePivotPixels: [209, 301],
        imageHeight: 525,
        imageWidth: 525,
        measurementUncertaintyPixels: 18,
      },
      constructionEvidence: {
        explicitInBrownDescription: [
          'one trough divided transversely into equal parts',
          'the divided trough is supported on an axis by a frame beneath',
          'falling water fills one side and vibrates the trough on its axis',
          'the filling side delivers its water while the opposite side is brought under the stream',
          'the alternating apparatus has been used as a water meter',
        ],
        engravingEvidence:
          'Brown’s engraving shows one long two-ended trough, a high transverse center division, one axle in a standard below it, a fixed elevated inlet flume, and water discharging from the lowered outer end.',
        reconstructionDisclosure:
          'Brown gives no dimensions, tilt limits, compartment capacity, flow rate, mass, center of gravity, tipping threshold, stop geometry, bearing friction, impact law, or timing. Those quantities, the symmetric stops, colors, free-surface rendering, flow tracers, and six-second cycle are independently engineered. The equal two-part rigid trough, single fixed axis, alternating fill-tip-discharge sequence, continuous fall, and equal-volume metering principle are source-grounded.',
      },
      officialPage: movement.sourceUrl,
      plate: 'Brown 1868, Movement 440',
    },
    stateAtInputAngle,
    stateAtTime,
    transmission: {
      fixedAxis:
        'The rigid trough transform is Rz(theta) about one fixed pivot; neither compartment has an independent pose.',
      gravityTorque:
        'tau_z=-g*(m_left*x_left+m_right*x_right), measured from the fixed pivot; a right-side load gives clockwise torque and a left-side load gives counterclockwise torque.',
      streamSelection:
        'The fixed stream is centered over the moving divider. Positive tilt shifts the divider top left of the stream so the right half receives it; negative tilt shifts the divider top right so the left half receives it.',
      symmetricStroke:
        'theta alternates between equal limits +14 degrees and -14 degrees, with exact zero speed and acceleration at both stops.',
    },
    troughAngleKinematicsAtPhase,
    update,
    waterStateAtPhase,
  };
  root.userData.cameraFitBounds = new THREE.Box3(
    new THREE.Vector3(-3.10, groundY, -1.20),
    new THREE.Vector3(4.00, 4.12, 1.20),
  );
  root.userData.cameraDistanceScale = 1.07;
  root.userData.cameraDirection = new THREE.Vector3(6.1, 7.2, 10.8);
  root.userData.groundFloorY = groundY;
  root.userData.hideGround=true;
  root.userData.solidReview={qualification:'Finite passages, water envelopes and contact geometry; bucket/trough motion and fill remain prescribed, without validated passive dynamics or fluid loads.'};
  root.traverse(object=>{for(const material of object.material?[].concat(object.material):[])material.fog=false;});
  root.userData.minimumDisplayCycleSeconds=cycleDuration;
  markShadows(root);
  base.receiveShadow = true;
  update(0);
  return {
    cameraDirection: root.userData.cameraDirection,
    root,
    update,
  };
}

export function createAuthoredTippingWaterMeterMovement(movement) {
  if (movement.id !== 440) return null;
  return tippingWaterMeter(movement);
}

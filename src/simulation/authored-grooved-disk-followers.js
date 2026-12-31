import * as THREE from 'three';
import {circle, disk as solidDisk, plate, poly, polygonClipping} from './finite-plate-geometry.js';
import {standardWithEye} from './ratchet-bar-working-parts.js';
import {
  PALETTE,
  makeBeam,
  markShadows,
  matte,
} from './primitives.js';

const FULL_TURN = Math.PI * 2;
const Z_AXIS = new THREE.Vector3(0, 0, 1);

function cylinderAlongZ(radius, length, material, segments = 40) {
  const cylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, length, segments),
    material,
  );
  cylinder.rotation.x = Math.PI / 2;
  return cylinder;
}

function rotate2(point, angle, target = new THREE.Vector2()) {
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  return target.set(
    cosine * point.x - sine * point.y,
    sine * point.x + cosine * point.y,
  );
}

class AnalyticGrooveCurve extends THREE.Curve {
  constructor(pointAtDiskAngle) {
    super();
    this.pointAtDiskAngle = pointAtDiskAngle;
  }

  getPoint(parameter, target = new THREE.Vector3()) {
    const point = this.pointAtDiskAngle(FULL_TURN * parameter);
    return target.set(point.x, point.y, 0);
  }
}

function groovedDiskFollower(movement) {
  const root = new THREE.Group();

  // The official page has no animation. Brown's groove centerline was
  // independently measured at eleven points and fitted with the smallest
  // periodic Fourier law that stays within the six-pixel plate uncertainty
  // while retaining exactly one lever maximum and one minimum per disk turn.
  const sourceImageWidth = 525;
  const sourceImageHeight = 525;
  const sourceScale = 0.012;
  const sourceRasterDiskCenter = new THREE.Vector2(256, 238);
  const sourceRasterDiskTop = new THREE.Vector2(256, 109);
  const sourceRasterDiskBottom = new THREE.Vector2(256, 367);
  const sourceRasterLeverPivot = new THREE.Vector2(348, 65);
  const sourceRasterFollowerPin = new THREE.Vector2(361, 238);
  const sourceRasterLeverGrip = new THREE.Vector2(438, 438);
  const sourceRasterBaseLeft = new THREE.Vector2(69, 470);
  const sourceRasterBaseRight = new THREE.Vector2(422, 470);
  const sourceRasterGrooveCenterline = [
    new THREE.Vector2(361, 238),
    new THREE.Vector2(357, 282),
    new THREE.Vector2(309, 331),
    new THREE.Vector2(253, 351),
    new THREE.Vector2(215, 330),
    new THREE.Vector2(204, 278),
    new THREE.Vector2(211, 210),
    new THREE.Vector2(226, 176),
    new THREE.Vector2(255, 159),
    new THREE.Vector2(330, 176),
    new THREE.Vector2(356, 218),
  ];
  const sourcePointToModel = ({ x, y }) => new THREE.Vector2(
    (x - sourceRasterDiskCenter.x) * sourceScale,
    (sourceRasterDiskCenter.y - y) * sourceScale,
  );
  const diskCenter = new THREE.Vector2(0, 0);
  const leverPivot = sourcePointToModel(sourceRasterLeverPivot);
  const sourceFollowerPin = sourcePointToModel(sourceRasterFollowerPin);
  const followerArmLength = sourceFollowerPin.distanceTo(leverPivot);
  const sourceLeverAngle = Math.atan2(
    sourceFollowerPin.y - leverPivot.y,
    sourceFollowerPin.x - leverPivot.x,
  );
  const sourceLeverGrip = sourcePointToModel(sourceRasterLeverGrip);
  const localLeverGrip = rotate2(
    sourceLeverGrip.clone().sub(leverPivot),
    -sourceLeverAngle,
  );
  const diskRadius = sourcePointToModel(sourceRasterDiskBottom).distanceTo(
    diskCenter,
  );
  const grooveHalfWidth = 0.11;
  const followerPinRadius = 0.075;
  const diskHubRadius = 0.20;
  const cyclePeriod = 4;
  const diskAngularSpeed = FULL_TURN / cyclePeriod;

  // Least-squares coefficients of the closed constraint fitted to the
  // measured public-domain groove. Three harmonics reproduce all eleven
  // measured centerline points within 3.82 px and avoid spurious reversals.
  const leverCosineCoefficients = [
    -1.611817613773575,
    0.14975457970993988,
    -0.05019698720293685,
    0.01818719405930787,
  ];
  const leverSineCoefficients = [
    0,
    0.08162942572087575,
    -0.005399287266358147,
    -0.012847346944809756,
  ];
  const sourcePhaseCorrection = -0.001719953070554947;

  const leverLawAtDiskAngle = (diskAngle) => {
    let leverAngle = leverCosineCoefficients[0] + sourcePhaseCorrection;
    let firstDerivative = 0;
    let secondDerivative = 0;
    for (let harmonic = 1;
      harmonic < leverCosineCoefficients.length;
      harmonic += 1) {
      const phase = harmonic * diskAngle;
      const cosine = Math.cos(phase);
      const sine = Math.sin(phase);
      const cosineCoefficient = leverCosineCoefficients[harmonic];
      const sineCoefficient = leverSineCoefficients[harmonic];
      leverAngle += cosineCoefficient * cosine
        + sineCoefficient * sine;
      firstDerivative += harmonic * (
        -cosineCoefficient * sine + sineCoefficient * cosine
      );
      secondDerivative -= harmonic ** 2 * (
        cosineCoefficient * cosine + sineCoefficient * sine
      );
    }
    return { firstDerivative, leverAngle, secondDerivative };
  };

  const groovePointAtDiskAngle = (diskAngle) => {
    const { leverAngle } = leverLawAtDiskAngle(diskAngle);
    const worldPin = leverPivot.clone().add(new THREE.Vector2(
      followerArmLength * Math.cos(leverAngle),
      followerArmLength * Math.sin(leverAngle),
    ));
    return rotate2(worldPin, -diskAngle);
  };

  const stateAtDiskAngle = (
    diskAngle,
    angularSpeed = diskAngularSpeed,
    angularAcceleration = 0,
  ) => {
    const law = leverLawAtDiskAngle(diskAngle);
    const leverAngularSpeed = law.firstDerivative * angularSpeed;
    const leverAngularAcceleration = law.secondDerivative
      * angularSpeed ** 2 + law.firstDerivative * angularAcceleration;
    const leverDirection = new THREE.Vector2(
      Math.cos(law.leverAngle),
      Math.sin(law.leverAngle),
    );
    const leverTangent = new THREE.Vector2(
      -Math.sin(law.leverAngle),
      Math.cos(law.leverAngle),
    );
    const followerPin = leverPivot.clone().addScaledVector(
      leverDirection,
      followerArmLength,
    );
    const followerPinVelocity = leverTangent.clone().multiplyScalar(
      followerArmLength * leverAngularSpeed,
    );
    const followerPinAcceleration = leverTangent.clone().multiplyScalar(
      followerArmLength * leverAngularAcceleration,
    ).addScaledVector(
      leverDirection,
      -followerArmLength * leverAngularSpeed ** 2,
    );
    const groovePointLocal = rotate2(followerPin, -diskAngle);
    const groovePointWorld = rotate2(groovePointLocal, diskAngle);
    const quarterTurnPin = new THREE.Vector2(-followerPin.y, followerPin.x);
    const relativeWorldVelocity = followerPinVelocity.clone()
      .addScaledVector(quarterTurnPin, -angularSpeed);
    const grooveSlidingVelocityLocal = rotate2(
      relativeWorldVelocity,
      -diskAngle,
    );
    const quarterTurnVelocity = new THREE.Vector2(
      -followerPinVelocity.y,
      followerPinVelocity.x,
    );
    const grooveSlidingAccelerationLocal = rotate2(
      followerPinAcceleration.clone()
        .addScaledVector(quarterTurnVelocity, -2 * angularSpeed)
        .addScaledVector(quarterTurnPin, -angularAcceleration)
        .addScaledVector(followerPin, -(angularSpeed ** 2)),
      -diskAngle,
    );
    const grooveRadius = groovePointLocal.length();
    let stage;
    if (Math.abs(leverAngularSpeed) < 1e-10) {
      stage = leverAngularAcceleration < 0
        ? 'lever-at-clockwise-extreme'
        : 'lever-at-counterclockwise-extreme';
    } else {
      stage = leverAngularSpeed > 0
        ? 'lever-vibrating-counterclockwise'
        : 'lever-vibrating-clockwise';
    }

    return {
      angularAcceleration,
      angularSpeed,
      diskAngle,
      diskOuterGrooveClearance: diskRadius - grooveRadius - grooveHalfWidth,
      followerArmLengthError: followerPin.distanceTo(leverPivot)
        - followerArmLength,
      followerPin: new THREE.Vector3(followerPin.x, followerPin.y, 0),
      followerPinAcceleration: new THREE.Vector3(
        followerPinAcceleration.x,
        followerPinAcceleration.y,
        0,
      ),
      followerPinVelocity: new THREE.Vector3(
        followerPinVelocity.x,
        followerPinVelocity.y,
        0,
      ),
      grooveCenterlineError: groovePointWorld.distanceTo(followerPin),
      grooveHubClearance: grooveRadius - grooveHalfWidth - diskHubRadius,
      groovePointLocal: new THREE.Vector3(
        groovePointLocal.x,
        groovePointLocal.y,
        0,
      ),
      groovePointWorld: new THREE.Vector3(
        groovePointWorld.x,
        groovePointWorld.y,
        0,
      ),
      grooveSlidingAccelerationLocal: new THREE.Vector3(
        grooveSlidingAccelerationLocal.x,
        grooveSlidingAccelerationLocal.y,
        0,
      ),
      grooveSlidingSpeed: grooveSlidingVelocityLocal.length(),
      grooveSlidingVelocityLocal: new THREE.Vector3(
        grooveSlidingVelocityLocal.x,
        grooveSlidingVelocityLocal.y,
        0,
      ),
      leverAngle: law.leverAngle,
      leverAngularAcceleration,
      leverAngularSpeed,
      pinRadialClearance: grooveHalfWidth - followerPinRadius,
      stage,
    };
  };

  const stateAtTime = (time) => {
    const diskAngle = diskAngularSpeed * time;
    return {
      ...stateAtDiskAngle(diskAngle),
      cycleIndex: Math.floor(time / cyclePeriod),
      cycleTime: THREE.MathUtils.euclideanModulo(time, cyclePeriod),
    };
  };

  const derivativeRoots = [];
  const rootSamples = 4096;
  let previousAngle = 0;
  let previousDerivative = leverLawAtDiskAngle(0).firstDerivative;
  for (let sample = 1; sample <= rootSamples; sample += 1) {
    const angle = FULL_TURN * sample / rootSamples;
    const derivative = leverLawAtDiskAngle(angle).firstDerivative;
    if (previousDerivative * derivative < 0) {
      let lower = previousAngle;
      let upper = angle;
      let lowerValue = previousDerivative;
      for (let iteration = 0; iteration < 60; iteration += 1) {
        const midpoint = (lower + upper) / 2;
        const midpointValue = leverLawAtDiskAngle(midpoint).firstDerivative;
        if (lowerValue * midpointValue <= 0) {
          upper = midpoint;
        } else {
          lower = midpoint;
          lowerValue = midpointValue;
        }
      }
      derivativeRoots.push((lower + upper) / 2);
    }
    previousAngle = angle;
    previousDerivative = derivative;
  }
  const leverTurningStates = derivativeRoots.map((angle) =>
    stateAtDiskAngle(angle, 0, 0));
  const minimumLeverAngle = Math.min(...leverTurningStates.map(
    (state) => state.leverAngle,
  ));
  const maximumLeverAngle = Math.max(...leverTurningStates.map(
    (state) => state.leverAngle,
  ));

  const grooveCurve = new AnalyticGrooveCurve(groovePointAtDiskAngle);
  const grooveFitPixelErrors = {};
  for (let index = 0;
    index < sourceRasterGrooveCenterline.length;
    index += 1) {
    const measured = sourcePointToModel(sourceRasterGrooveCenterline[index]);
    let minimumError = Infinity;
    for (let sample = 0; sample < 8192; sample += 1) {
      const modeled = groovePointAtDiskAngle(FULL_TURN * sample / 8192);
      minimumError = Math.min(minimumError, measured.distanceTo(modeled));
    }
    grooveFitPixelErrors[`point${index}`] = minimumError / sourceScale;
  }

  const driverMaterial = matte(PALETTE.driver, {
    metalness: 0.14,
    roughness: 0.58,
  });
  const drivenMaterial = matte(PALETTE.driven, {
    metalness: 0.15,
    roughness: 0.58,
  });
  const darkMaterial = matte(PALETTE.ink, {
    metalness: 0.23,
    roughness: 0.47,
  });
  const frameMaterial = matte(PALETTE.frame, {
    metalness: 0.12,
    roughness: 0.68,
  });
  const brassMaterial = matte(PALETTE.brass, {
    metalness: 0.28,
    roughness: 0.50,
  });
  const whiteMaterial = matte(PALETTE.white, { roughness: 0.43 });

  const disk = new THREE.Group();
  disk.userData.axis = Z_AXIS.clone();
  disk.userData.role = 'fixed-axis-revolving-grooved-disk';
  const diskRotor = new THREE.Group();
  diskRotor.userData.role = 'rigid-disk-and-face-groove';
  disk.add(diskRotor);
  root.add(disk);
  // Mill the actual closed channel. The former raised tubes filled the very
  // space in which the follower was supposed to run.
  const grooveSamples = 720, grooveFloorZ = -0.04, diskFrontZ = 0.18;
  const offsetLoops = [-1, 1].map(side => Array.from({length: grooveSamples}, (_, i) => {
    const angle = i * FULL_TURN / grooveSamples, point = groovePointAtDiskAngle(angle);
    const tangent = groovePointAtDiskAngle(angle + 1e-5).sub(groovePointAtDiskAngle(angle - 1e-5)).normalize();
    return point.add(new THREE.Vector2(-tangent.y, tangent.x).multiplyScalar(side * grooveHalfWidth)).toArray();
  }));
  const grooveSection = polygonClipping.xor(...offsetLoops.map(poly));
  const lands = polygonClipping.difference(poly(circle([0, 0], diskRadius, 256)), grooveSection);
  const diskBody = new THREE.Mesh(solidDisk(diskRadius, -0.18, -0.05, 256), driverMaterial);
  diskBody.userData.role = 'solid-driver-disk';
  diskRotor.add(diskBody);
  const diskRim = new THREE.Mesh(
    new THREE.TorusGeometry(diskRadius * 0.965, diskRadius * 0.035, 10, 80), darkMaterial,
  );
  diskRim.userData.role = 'dark-disk-rim';
  // An inked edge on the plate, not a separate part.
  diskRim.visible = false;
  diskRim.userData.retiredInkOutline = true;
  diskRotor.add(diskRim);
  const grooveOuter = new THREE.Mesh(plate(lands, -0.05, diskFrontZ), driverMaterial);
  grooveOuter.userData.role = 'closed-face-groove-outer-walls';
  const grooveFloor = new THREE.Mesh(plate(grooveSection, -0.05, grooveFloorZ), darkMaterial);
  grooveFloor.userData.role = 'recessed-face-groove-floor';
  diskRotor.add(grooveOuter, grooveFloor);
  // The rear crank handle sweeps to -0.65. Keep the A-frame behind it
  // and leave the front of the shaft just proud of the disk.
  const frameZ = -0.86;
  const shaftBack = frameZ - 0.18;
  const shaftFront = diskFrontZ + 0.015;
  const diskHub = cylinderAlongZ(diskHubRadius, shaftFront - shaftBack,
    darkMaterial, 36);
  diskHub.position.z = (shaftFront + shaftBack) / 2;
  diskHub.userData.role = 'fixed-center-disk-shaft-hub';
  diskRotor.add(diskHub);
  const diskIndex = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.065, 0.035),
    whiteMaterial,
  );
  diskIndex.position.set(diskRadius * 0.68, 0, 0.42);
  diskIndex.userData.role = 'white-disk-rotation-index';
  diskRotor.add(diskIndex);

  // Brown dots a crank arm behind the disk, up and to the left of the hub
  // (raster 165,177 at the source phase): the hand crank that turns the
  // disk. It is keyed on the shaft against the disk's plain back face and
  // carries a plain handle pointing rearward. The disk itself is opaque (its
  // groove is on the front face); the viewer can rotate to see the crank.
  // His dashed lever at its other extreme is a second pose, not a part, and
  // is not drawn.
  const sourceDiskAngle = stateAtTime(0).diskAngle;
  const rearArmTip = rotate2(
    sourcePointToModel(new THREE.Vector2(165, 177)),
    -sourceDiskAngle,
  );
  const rearArmHalfWidth = 0.095;
  const rearArmNormal = new THREE.Vector2(-rearArmTip.y, rearArmTip.x)
    .setLength(rearArmHalfWidth);
  const rearArmOutline = polygonClipping.difference(
    polygonClipping.union(
      poly(circle([0, 0], diskHubRadius + 0.07, 48)),
      poly([
        [rearArmNormal.x, rearArmNormal.y],
        [rearArmTip.x + rearArmNormal.x, rearArmTip.y + rearArmNormal.y],
        [rearArmTip.x - rearArmNormal.x, rearArmTip.y - rearArmNormal.y],
        [-rearArmNormal.x, -rearArmNormal.y],
      ]),
      poly(circle([rearArmTip.x, rearArmTip.y], rearArmHalfWidth, 24)),
    ),
    poly(circle([0, 0], diskHubRadius, 48)),
  );
  // A deeper shade, standing 0.02 off the disk's back face on its shaft,
  // so from behind it reads as a separate crank and not a hairline.
  const rearArmMaterial = driverMaterial.clone();
  rearArmMaterial.color.multiplyScalar(0.72);
  const rearArm = new THREE.Mesh(plate(rearArmOutline, -0.34, -0.20),
    rearArmMaterial);
  rearArm.userData.role = 'rear-hand-crank-arm-keyed-on-disk-shaft';
  diskRotor.add(rearArm);
  // A plain round handle on the arm's end, clear in front of the frame.
  // Pass 98: it runs on through the arm's round end and stops 0.005 inside
  // its front face (z -0.20), flush with the arm's front rather than ending
  // midway in the arm; its rear end is unchanged (z -0.65).
  const crankHandle = cylinderAlongZ(0.075, 0.445, darkMaterial, 32);
  crankHandle.position.set(rearArmTip.x, rearArmTip.y, -0.4275);
  crankHandle.userData.role = 'rear-hand-crank-handle';
  diskRotor.add(crankHandle);

  const lever = new THREE.Group();
  const leverHalfDepth = 0.13;
  const leverZ = diskFrontZ + 0.03 + leverHalfDepth;
  lever.position.set(leverPivot.x, leverPivot.y, leverZ);
  lever.userData.axis = Z_AXIS.clone();
  lever.userData.role = 'fixed-pivot-groove-driven-vibrating-lever';
  root.add(lever);
  const leverPivotPinRadius = 0.24;
  const leverGripAngle = Math.atan2(localLeverGrip.y, localLeverGrip.x);
  const leverLength = Math.hypot(localLeverGrip.x, localLeverGrip.y);
  const leverOutline = polygonClipping.difference(
    polygonClipping.union(
      poly(circle([0, 0], leverPivotPinRadius + 0.13, 64)),
      poly([[0, -0.125], [leverLength, -0.125], [leverLength, 0.125], [0, 0.125]]),
      poly(circle([leverLength, 0], 0.125, 32)),
    ),
    poly(circle([0, 0], leverPivotPinRadius + 0.012, 64)),
  );
  const leverBody = new THREE.Mesh(
    plate(leverOutline, -leverHalfDepth, leverHalfDepth),
    drivenMaterial,
  );
  leverBody.rotation.z = leverGripAngle;
  leverBody.userData.role = 'long-rigid-output-lever';
  lever.add(leverBody);
  const bodyYAtPin = localLeverGrip.y * followerArmLength
    / localLeverGrip.x;
  // Pass 92: one flat bracket whose end is a round eye concentric with the
  // follower pin (r .13 round the .075 pin), not a square end at its axis.
  const followerBracket = new THREE.Mesh(plate(polygonClipping.union(
    poly([[followerArmLength - 0.065, Math.min(0, bodyYAtPin)], [followerArmLength + 0.065, Math.min(0, bodyYAtPin)],
      [followerArmLength + 0.065, Math.max(0, bodyYAtPin)], [followerArmLength - 0.065, Math.max(0, bodyYAtPin)]]),
    poly(circle([followerArmLength, 0], 0.13, 48)),
  ), -0.12, 0.12), drivenMaterial);
  followerBracket.userData.role = 'rigid-offset-pin-bracket-on-lever';
  lever.add(followerBracket);
  // The tip still reaches z = 0, 0.04 above the floor. The opposite
  // end seats just inside the head on the lever's front face.
  const followerLength = leverZ + leverHalfDepth + 0.01;
  const followerPin = cylinderAlongZ(followerPinRadius, followerLength,
    brassMaterial, 28);
  followerPin.position.set(followerArmLength, 0, followerLength / 2 - leverZ);
  followerPin.userData.role = 'fixed-pin-sliding-in-disk-face-groove';
  lever.add(followerPin);
  // Brown draws the pin head as a plain stud, not a white marker.
  const followerHead = cylinderAlongZ(0.14, 0.12,
    brassMaterial, 28);
  followerHead.position.set(followerArmLength, 0, 0.19);
  followerHead.userData.role = 'visible-groove-follower-head';
  lever.add(followerHead);
  const leverIndex = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.055, 0.035),
    whiteMaterial,
  );
  leverIndex.position.set(
    localLeverGrip.x * 0.68,
    localLeverGrip.y * 0.68,
    0.18,
  );
  leverIndex.rotation.z = Math.atan2(localLeverGrip.y, localLeverGrip.x);
  leverIndex.userData.role = 'white-lever-vibration-index';
  lever.add(leverIndex);
  // The fulcrum pin runs back through the lever bore to the hidden rear
  // brace; Brown draws no other support for the upper fulcrum.
  const pivotBack = frameZ - 0.16;
  const pivotFront = leverZ + leverHalfDepth + 0.01;
  const leverPivotPin = cylinderAlongZ(leverPivotPinRadius, pivotFront - pivotBack,
    darkMaterial, 36);
  leverPivotPin.position.set(leverPivot.x, leverPivot.y, (pivotFront + pivotBack) / 2);
  leverPivotPin.userData.role = 'fixed-output-lever-fulcrum';
  root.add(leverPivotPin);

  const baseY = sourcePointToModel(sourceRasterBaseLeft).y;
  const baseLeftX = sourcePointToModel(sourceRasterBaseLeft).x;
  const baseRightX = sourcePointToModel(sourceRasterBaseRight).x;
  // Brown's base is a deep plank; its top edge is raster y 454.
  const base = makeBeam(
    new THREE.Vector3(baseLeftX, baseY, frameZ - 0.02),
    new THREE.Vector3(baseRightX, baseY, frameZ - 0.02),
    { color: PALETTE.frame, depth: 0.38, thickness: 0.42 },
  );
  base.userData.role = 'fixed-display-base';
  const leftDiskBrace = makeBeam(
    new THREE.Vector3(-1.72, baseY + 0.13, frameZ),
    new THREE.Vector3(-0.30, -0.12, frameZ),
    { color: PALETTE.frame, depth: 0.32, thickness: 0.24 },
  );
  leftDiskBrace.userData.role = 'fixed-left-disk-bearing-brace';
  const rightDiskBrace = makeBeam(
    new THREE.Vector3(1.42, baseY + 0.13, frameZ),
    new THREE.Vector3(0.30, -0.12, frameZ),
    { color: PALETTE.frame, depth: 0.32, thickness: 0.24 },
  );
  rightDiskBrace.userData.role = 'fixed-right-disk-bearing-brace';
  // Hidden rear bearing: the revolving shaft runs in its bore and the A-frame
  // legs and the fulcrum brace meet on it, all behind the disk. p104: 0.005
  // deeper than the leg braces each side so their end faces do not z-fight.
  const rearBearing = new THREE.Mesh(
    plate(polygonClipping.difference(poly(circle([0, 0], 0.42, 64)),
      poly(circle([0, 0], diskHubRadius + 0.012, 48))), frameZ - 0.165, frameZ + 0.165),
    frameMaterial,
  );
  rearBearing.userData.role = 'fixed-rear-disk-shaft-bearing';
  // Brown draws no standard under the right lever: the long bar at the right
  // is the lever itself, and its dashed twin is the lever's other extreme.
  // The fulcrum is carried by one brace behind the disk, whose visible upper
  // end matches the bar leaving the fulcrum down-left in the plate.
  // p104: the brace is one extrusion whose upper end is a round eye
  // concentric with the fulcrum pin, joined to the bar by tangent fillets
  // (the shared standard-with-eye outline); the pin is pressed through it.
  const leverPivotDirection = leverPivot.clone().normalize();
  const braceEyeRadius = leverPivotPinRadius + 0.12;
  const braceOutline = standardWithEye({
    half: 0.11,
    bottom: -(leverPivot.length() - 0.30),
    eyeRadius: braceEyeRadius,
    boreRadius: leverPivotPinRadius - 0.004,
    fillet: 0.10,
  });
  const upperCrossBrace = new THREE.Mesh(plate(braceOutline, frameZ - 0.15, frameZ + 0.15),
    frameMaterial);
  upperCrossBrace.position.set(leverPivot.x, leverPivot.y, 0);
  // The outline's post runs down -y from the eye; turn it to the hub.
  upperCrossBrace.rotation.z = Math.atan2(leverPivotDirection.y,
    leverPivotDirection.x) - Math.PI / 2;
  upperCrossBrace.userData.eyeRadius = braceEyeRadius;
  upperCrossBrace.userData.role = 'fixed-upper-fulcrum-brace-behind-disk';
  root.add(base, leftDiskBrace, rightDiskBrace, rearBearing,
    upperCrossBrace);

  const sourceIdealizationPixelErrors = {
    diskBottom: sourcePointToModel(sourceRasterDiskBottom).distanceTo(
      new THREE.Vector2(0, -diskRadius),
    ) / sourceScale,
    diskCenter: 0,
    diskTop: sourcePointToModel(sourceRasterDiskTop).distanceTo(
      new THREE.Vector2(0, diskRadius),
    ) / sourceScale,
    followerPin: stateAtTime(0).followerPin.distanceTo(new THREE.Vector3(
      sourceFollowerPin.x,
      sourceFollowerPin.y,
      0,
    )) / sourceScale,
    leverGrip: rotate2(localLeverGrip, sourceLeverAngle)
      .add(leverPivot).distanceTo(sourceLeverGrip) / sourceScale,
    leverPivot: 0,
  };

  root.userData.archetype = movement.archetype;
  root.userData.blocks = {
    base,
    disk,
    diskBody,
    diskHub,
    diskIndex,
    diskRim,
    diskRotor,
    followerBracket,
    followerHead,
    followerPin,
    grooveFloor,
    grooveOuter,
    leftDiskBrace,
    lever,
    leverBody,
    leverIndex,
    leverPivotPin,
    crankHandle,
    rearArm,
    rearBearing,
    rightDiskBrace,
    upperCrossBrace,
  };
  root.userData.cameraFitBounds = new THREE.Box3(
    new THREE.Vector3(-2.35, baseY - 0.24, -1.30),
    new THREE.Vector3(2.55, 2.48, 1.35),
  );
  root.userData.geometry = {
    cyclePeriod,
    diskAngularSpeed,
    diskHubRadius,
    diskRadius,
    followerArmLength,
    followerPinRadius,
    grooveHalfWidth,
    grooveSamples,
    grooveFloorZ,
    diskFrontZ,
    leverCosineCoefficients: [...leverCosineCoefficients],
    leverSineCoefficients: [...leverSineCoefficients],
    maximumLeverAngle,
    minimumLeverAngle,
    sourceLeverAngle,
    sourcePhaseCorrection,
    sourceScale,
  };
  root.userData.grooveCurve = grooveCurve;
  root.userData.groovePointAtDiskAngle = groovePointAtDiskAngle;
  root.userData.leverLawAtDiskAngle = leverLawAtDiskAngle;
  root.userData.mechanism =
    'one rigid disk revolves about one fixed shaft while one pin fixed to the long right-hand lever remains inside one closed groove in the disk face; the groove is the exact disk-frame trajectory of that pin, so one disk revolution produces one smooth angular vibration of the lever about its fixed upper fulcrum';
  root.userData.movement = movement;
  root.userData.sourceAnimation = {
    available: false,
    independentlyReconstructed: true,
    reason:
      'The official Movement 281 page marks its animation unavailable. The motion is reconstructed from Brown’s public-domain plate by fitting one smooth periodic closed constraint to the measured groove centerline.',
    sourceUrl: movement.sourceUrl,
  };
  root.userData.sourcePointToModel = sourcePointToModel;
  root.userData.sourceReference = {
    officialDescription: movement.description,
    plate281: {
      fitMethod:
        'three-harmonic periodic lever law fitted to an eleven-point centripetal spline of the engraved groove; higher harmonics were deliberately rejected because they introduced false lever reversals',
      grooveFitPixelErrors,
      imageHeight: sourceImageHeight,
      imageWidth: sourceImageWidth,
      inferredTopology:
        'one fixed-axis revolving disk, one closed face groove, one fixed-radius follower pin carried rigidly by one long lever, and one fixed lever fulcrum above and to the right of the disk',
      measurementUncertaintyPixels: 6,
      rasterBaseLeft: {
        x: sourceRasterBaseLeft.x,
        y: sourceRasterBaseLeft.y,
      },
      rasterBaseRight: {
        x: sourceRasterBaseRight.x,
        y: sourceRasterBaseRight.y,
      },
      rasterDiskBottom: {
        x: sourceRasterDiskBottom.x,
        y: sourceRasterDiskBottom.y,
      },
      rasterDiskCenter: {
        x: sourceRasterDiskCenter.x,
        y: sourceRasterDiskCenter.y,
      },
      rasterDiskTop: {
        x: sourceRasterDiskTop.x,
        y: sourceRasterDiskTop.y,
      },
      rasterFollowerPin: {
        x: sourceRasterFollowerPin.x,
        y: sourceRasterFollowerPin.y,
      },
      rasterGrooveCenterline: sourceRasterGrooveCenterline.map((point) => ({
        x: point.x,
        y: point.y,
      })),
      rasterLeverGrip: {
        x: sourceRasterLeverGrip.x,
        y: sourceRasterLeverGrip.y,
      },
      rasterLeverPivot: {
        x: sourceRasterLeverPivot.x,
        y: sourceRasterLeverPivot.y,
      },
      sourceIdealizationPixelErrors,
    },
    primaryScan: {
      archiveIdentifier: 'fivehundredseven00browiala',
      descriptionPage: 75,
      edition: 21,
      illustrationPage: 74,
      publicationYear: 1908,
    },
    sourceUrl: movement.sourceUrl,
  };
  root.userData.stateAtDiskAngle = stateAtDiskAngle;
  root.userData.stateAtTime = stateAtTime;
  root.userData.timeline = {
    cyclePeriod,
    diskTurnsPerCycle: 1,
    leverTurningAngles: [...derivativeRoots],
    sourceTime: 0,
  };
  root.userData.transmission = {
    closedGrooveConstraint:
      'grooveWorld(diskAngle, same parameter) = followerPinWorld with zero centerline error',
    input: 'one continuously counterclockwise revolving disk',
    leverAngularStroke: maximumLeverAngle - minimumLeverAngle,
    output: 'one smooth fixed-pivot angular lever vibration per disk turn',
    pinSlotRadialClearance: grooveHalfWidth - followerPinRadius,
  };

  const update = (time) => {
    const state = stateAtTime(time);
    diskRotor.rotation.z = state.diskAngle;
    disk.userData.angularAcceleration = state.angularAcceleration;
    disk.userData.angularSpeed = state.angularSpeed;
    lever.rotation.z = state.leverAngle;
    lever.userData.angularAcceleration = state.leverAngularAcceleration;
    lever.userData.angularSpeed = state.leverAngularSpeed;
    root.userData.contacts = {
      followerGroove: {
        active: true,
        centerlineError: state.grooveCenterlineError,
        radialClearance: state.pinRadialClearance,
        slidingSpeed: state.grooveSlidingSpeed,
      },
    };
    root.userData.kinematics = state;
  };

  update(0);
  root.userData.hideGround = true;
  // A narrow field keeps the front lever from growing against Brown's
  // flat elevation.
  root.userData.cameraFov = 14;
  root.traverse(object => {
    for (const material of object.material ? [].concat(object.material) : []) material.fog = false;
  });
  markShadows(root);
  return {
    root,
    update,
    cameraDirection: new THREE.Vector3(4.8, 3.5, 10.8),
  };
}

export function createAuthoredGroovedDiskFollowerMovement(movement) {
  if (movement.id !== 281) return null;
  const result = groovedDiskFollower(movement);
  result.root.userData.fidelity = 'authored';
  return result;
}

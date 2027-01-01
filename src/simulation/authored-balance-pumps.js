import * as THREE from 'three';
import {applyCutawayFor} from './cutaway-presentations.js';
import {correctBalancePumps} from './fountain-balance-working-parts.js';
import { waterVolumeMaterial } from './water-volume.js';
import { circle, plate, poly, polygonClipping } from './finite-plate-geometry.js';
import { stackedFluidGeometry } from './stacked-fluid-volume.js';
import { WaterStream, ballisticPath, guidedPath, joinPaths, collectWaterStreams } from './water-stream.js';
import { curvedPipeWall } from './finite-fluid-passages.js';
import { horizontalPlate, horizontalTurned } from './horizontal-turbine-solids.js';
import {
  PALETTE,
  markShadows,
  matte,
} from './primitives.js';

const FULL_TURN = Math.PI * 2;
const Y_AXIS = new THREE.Vector3(0, 1, 0);

function addRole(object, role) {
  object.userData.role = role;
  return object;
}

function smootherStep(value) {
  const x = THREE.MathUtils.clamp(value, 0, 1);
  return x ** 3 * (10 + x * (-15 + 6 * x));
}

function setRodBetween(mesh, start, end) {
  const delta = end.clone().sub(start);
  const length = Math.max(0.001, delta.length());
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.scale.y = length;
  mesh.quaternion.setFromUnitVectors(Y_AXIS, delta.normalize());
}

// Two-link limb: the joint between start and end, bent toward pole.
function limbJoint(start, end, upperLength, lowerLength, pole) {
  const along = end.clone().sub(start);
  const distance = THREE.MathUtils.clamp(along.length(),
    Math.abs(upperLength - lowerLength) + 1e-4, upperLength + lowerLength - 1e-4);
  along.normalize();
  const x = (upperLength ** 2 - lowerLength ** 2 + distance ** 2) / (2 * distance);
  const h = Math.sqrt(Math.max(0, upperLength ** 2 - x ** 2));
  const bend = pole.clone().addScaledVector(along, -pole.dot(along)).normalize();
  return start.clone().addScaledVector(along, x).addScaledVector(bend, h);
}

// Limbs can pass through straight down. Measuring the swing from +Y
// there would give the sleeve a fast, spurious twist around its own axis.
const down = new THREE.Vector3(0, -1, 0);
const halfTurnX = new THREE.Quaternion(1, 0, 0, 0);
function placeCapsule(mesh, start, end) {
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(down, end.clone().sub(start).normalize()).multiply(halfTurnX);
}

// The front and rear rails are tied below the swept beam, with both
// sets of knees over the banks. Their inside faces clear the pitmans.
function balanceFrame(root, material, beamPivot, bankTopY) {
  const support = addRole(new THREE.Group(), 'fixed-platform-and-frame-supporting-central-beam-pivot');
  root.add(support);
  const member = (geometry, role) => {
    const mesh = addRole(new THREE.Mesh(geometry, material), role);
    support.add(mesh);
    return mesh;
  };
  const underside = 1.44, top = 1.66, halfSlot = .37, edge = .68;
  const rail = side => poly([[-2.125, side * halfSlot], [2.125, side * halfSlot],
    [2.125, side * edge], [-2.125, side * edge]]);
  const platform = member(horizontalPlate([...rail(-1), ...rail(1)], underside, top), 'paired-pump-platform-rails');
  const posts = [], ties = [];
  for (const side of [-1, 1]) {
    // A 45° brace with the ends cut flush to the post and rail.
    const bent = poly([[1.64, bankTopY], [1.88, bankTopY], [1.88, underside],
      [1.64, underside], [1.64, .84], [1.04, underside], [.84, underside],
      [1.64, .64]].map(([x,y]) => [side*x, y]));
    for (const z of [-.52, .52]) {
      posts.push(member(plate(bent, z - .12, z + .12), 'braced-post-on-well-bank'));
    }
    const tie = member(new THREE.BoxGeometry(.22, .20, .8), 'cross-tie-below-rocking-beam');
    tie.position.set(side * 1.76, underside - .10, 0);
    ties.push(tie);
  }
  const y = beamPivot.y, r = .23;
  const lug = polygonClipping.difference(
    polygonClipping.union(poly([[-r, top], [r, top], [r, y], [-r, y]]), poly(circle([0, y], r, 80))),
    poly(circle([0, y], .171, 80)));
  const pivotStand = member(plate(lug, -.64, -.40), 'bored-pivot-stand-on-rear-rail');
  return { support, platform, posts, ties, pivotStand };
}

// Brown's operator stands astride the pivot. Each leg reaches a fixed
// foothold and each arm closes on the hand bar carried by the beam.
function addBalanceBeamOperator(root, { beam, beamPivot, beamMaterial }) {
  const scale = 1.4;
  const thigh = 0.625, shin = 0.59, thighRadius = 0.095, shinRadius = 0.08;
  const beamTop = 0.07, ankleLift = 0.10;
  const feetX = [-0.635, 0.635];
  const barY = 1.62, barZ = 0.46, barEnds = [-1.28, 1.28], handsX = [-0.56, 0.56];
  const yaw = THREE.MathUtils.degToRad(16);
  // Pass 101: brown cloth, not the beam's orange, so the arms and hands read
  // against the hand bar, stanchions and beam.
  const jacketMaterial = matte(0x6e5440, { metalness: 0.02, roughness: 0.76 });
  const trouserMaterial = matte(0x4d5d6c, { metalness: 0.02, roughness: 0.8 });
  const skinMaterial = matte(0xe8b48f, { metalness: 0.0, roughness: 0.8 });
  const darkMaterial = matte(PALETTE.ink, { metalness: 0.24, roughness: 0.48, side: THREE.DoubleSide });

  // Hand-bar and its two stanchions, rigid with the beam.
  const handBar = addRole(new THREE.Group(), 'hand-bar-carried-by-rocking-beam');
  beam.add(handBar);
  const barStart = new THREE.Vector3(barEnds[0] - 0.05, barY, barZ);
  const barEnd = new THREE.Vector3(barEnds[1] + 0.05, barY, barZ);
  const bar = addRole(new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 1, 20), beamMaterial), 'operator-hand-bar');
  setRodBetween(bar, barStart, barEnd);
  handBar.add(bar);
  for (const x of barEnds) {
    const post = addRole(new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 1, 16), beamMaterial), 'hand-bar-stanchion-on-beam');
    setRodBetween(post, new THREE.Vector3(x, beamTop - 0.02, 0.06), new THREE.Vector3(x, barY, barZ));
    handBar.add(post);
  }

  const person = addRole(new THREE.Group(), 'operator-standing-on-rocking-beam');
  root.add(person);
  const body = new THREE.Group();
  body.rotation.y = yaw;
  person.add(body);
  const jacketProfile = [
    [0, -0.20], [0.16, -0.20], [0.178, -0.15], [0.172, -0.04],
    [0.165, 0.10], [0.178, 0.26], [0.182, 0.40], [0.255, 0.46],
    [0.265, 0.50], [0.235, 0.545], [0.16, 0.575], [0.08, 0.60], [0, 0.605],
  ].map(([r, y]) => new THREE.Vector2(r * scale, y * scale));
  const torso = addRole(new THREE.Mesh(new THREE.LatheGeometry(jacketProfile, 36), jacketMaterial),
    'operator-jacket-torso');
  torso.scale.z = 0.72;
  body.add(torso);
  const head = addRole(new THREE.Mesh(new THREE.SphereGeometry(0.15 * scale, 28, 18), skinMaterial),
    'operator-head');
  head.scale.set(0.92, 1.12, 0.88);
  head.position.y = 0.80 * scale;
  body.add(head);
  const neck = addRole(new THREE.Mesh(new THREE.CylinderGeometry(
    0.065 * scale, 0.075 * scale, 0.14 * scale, 18), skinMaterial), 'operator-neck');
  neck.position.y = 0.66 * scale;
  body.add(neck);
  // Brown's operator wears a round-crowned hat with a narrow brim.
  const hat = addRole(new THREE.Mesh(new THREE.LatheGeometry([
    new THREE.Vector2(0, 0.13), new THREE.Vector2(0.10, 0.125), new THREE.Vector2(0.14, 0.09),
    new THREE.Vector2(0.15, 0.02), new THREE.Vector2(0.21, 0.01), new THREE.Vector2(0.21, -0.01),
    new THREE.Vector2(0.14, -0.01), new THREE.Vector2(0, -0.01),
  ].map(v => v.multiplyScalar(scale)), 32), darkMaterial), 'operator-hat');
  hat.position.y = 0.90 * scale;
  body.add(hat);
  const seat = addRole(new THREE.Mesh(
    new THREE.CapsuleGeometry(0.12, 0.10, 8, 18).rotateZ(Math.PI / 2), trouserMaterial),
    'operator-trouser-seat');
  seat.scale.z = 0.9;
  seat.position.y = -0.27 * scale + 0.03;
  body.add(seat);

  const capsule = (radius, length, material, role) => {
    const mesh = addRole(new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 8, 16), material), role);
    root.add(mesh);
    return mesh;
  };
  const legs = feetX.map((x, index) => {
    const foot = addRole(new THREE.Mesh(
      new THREE.BoxGeometry(0.13, 0.08, 0.30).translate(0, 0, 0.05), darkMaterial), 'operator-shoe-on-beam');
    foot.position.set(x, beamTop + 0.04, 0);
    foot.rotation.y = yaw;
    beam.add(foot);
    return {
      ankle: new THREE.Vector3(x, beamTop + ankleLift, 0),
      side: index === 0 ? -1 : 1,
      thigh: capsule(thighRadius, thigh, trouserMaterial, 'operator-thigh'),
      shin: capsule(shinRadius, shin, trouserMaterial, 'operator-shin'),
    };
  });
  const upperArm = 0.50, forearm = 0.48;
  const arms = handsX.map((x, index) => ({
    grip: new THREE.Vector3(x, barY + .05, barZ - .055),
    wrist: new THREE.Vector3(x, barY + .05, barZ - .125),
    side: index === 0 ? -1 : 1,
    upper: capsule(0.058 * scale, upperArm, jacketMaterial, 'operator-upper-arm'),
    lower: capsule(0.052 * scale, forearm, jacketMaterial, 'operator-forearm'),
    hand: addRole(new THREE.Mesh(new THREE.SphereGeometry(0.062 * scale, 16, 10), skinMaterial),
      'operator-hand-gripping-bar'),
  }));
  arms.forEach(arm => root.add(arm.hand));

  const onBeam = (local, angle) => new THREE.Vector3(
    beamPivot.x + local.x * Math.cos(angle) - local.y * Math.sin(angle),
    beamPivot.y + local.x * Math.sin(angle) + local.y * Math.cos(angle),
    beamPivot.z + local.z,
  );
  const across = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const facing = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const update = ({ beamAngle: angle, cycleAngle }) => {
    // Transfer weight toward the descending end before it reaches bottom.
    // The two level crossings have opposite poses. Roll the whole upper
    // body around the hips and carry the shoulder anchors with the jacket.
    const shift = -Math.cos(cycleAngle - 0.5);
    const hip = beamPivot.clone().add(new THREE.Vector3(.24 * shift, 1.04 - .065 * shift ** 2, 0));
    person.rotation.z = -.18 * shift;
    person.position.copy(Y_AXIS).multiplyScalar(.27 * scale).applyQuaternion(person.quaternion).add(hip);
    const lateral = across.clone().applyQuaternion(person.quaternion);
    for (const leg of legs) {
      const hipJoint = hip.clone().addScaledVector(lateral, leg.side * 0.13);
      const ankle = onBeam(leg.ankle, angle);
      const pole = facing.clone().addScaledVector(across, leg.side * 0.35);
      const knee = limbJoint(hipJoint, ankle, thigh, shin, pole);
      placeCapsule(leg.thigh, hipJoint, knee);
      placeCapsule(leg.shin, knee, ankle);
    }
    for (const arm of arms) {
      const shoulder = Y_AXIS.clone().multiplyScalar(.45 * scale)
        .applyQuaternion(person.quaternion).add(person.position).addScaledVector(lateral, arm.side * .24 * scale);
      const wrist = onBeam(arm.wrist, angle);
      const pole = across.clone().multiplyScalar(arm.side).addScaledVector(facing, -1.2);
      const elbow = limbJoint(shoulder, wrist, upperArm, forearm, pole);
      placeCapsule(arm.upper, shoulder, elbow);
      placeCapsule(arm.lower, elbow, wrist);
      arm.hand.position.copy(onBeam(arm.grip, angle));
    }
  };
  return { handBar, person, update };
}

function balancePumps(movement) {
  const root = new THREE.Group();
  const cycleDuration = 6.2;
  const inputAngularSpeed = FULL_TURN / cycleDuration;
  const beamAmplitude = THREE.MathUtils.degToRad(14);
  const beamPivot = new THREE.Vector3(0, 2.05, 0);
  const beamHalfLength = 2.85;
  const attachmentRadius = 1.00;
  const cylinderOffset = 0.68;
  const pitmanLength = 1.42;
  const pistonRodOffset = 1.15;
  const cylinderBottomY = -1.25;
  const cylinderTopY = -0.05;
  const cylinderHeight = cylinderTopY - cylinderBottomY;
  const cylinderInnerRadius = 0.255;
  const pistonRadius = 0.235;
  const reservoirSurfaceY = -0.98;
  const groundY = -1.52;
  const nominalPistonSpeed = attachmentRadius * beamAmplitude
    * inputAngularSpeed * 1.14;

  const pumpKinematics = (
    side,
    beamAngle,
    beamAngularVelocity,
    beamAngularAcceleration,
  ) => {
    const attachmentLocalX = side * attachmentRadius;
    const sliderX = side * cylinderOffset;
    const cosine = Math.cos(beamAngle);
    const sine = Math.sin(beamAngle);
    const beamPin = new THREE.Vector3(
      beamPivot.x + attachmentLocalX * cosine,
      beamPivot.y + attachmentLocalX * sine,
      0,
    );
    const horizontalOffset = sliderX - beamPin.x;
    const verticalDrop = Math.sqrt(Math.max(
      0,
      pitmanLength ** 2 - horizontalOffset ** 2,
    ));
    const crossheadY = beamPin.y - verticalDrop;
    const crosshead = new THREE.Vector3(sliderX, crossheadY, 0);
    const piston = new THREE.Vector3(
      sliderX,
      crossheadY - pistonRodOffset,
      0,
    );

    const horizontalOffsetDerivative = attachmentLocalX * sine;
    const horizontalOffsetSecondDerivative = attachmentLocalX * cosine;
    const product = horizontalOffset * horizontalOffsetDerivative;
    const productDerivative = horizontalOffsetDerivative ** 2
      + horizontalOffset * horizontalOffsetSecondDerivative;
    const crossheadDerivativeByBeamAngle = attachmentLocalX * cosine
      + product / verticalDrop;
    const crossheadSecondDerivativeByBeamAngle = -attachmentLocalX * sine
      + productDerivative / verticalDrop
      + product ** 2 / verticalDrop ** 3;
    const pistonVelocity = crossheadDerivativeByBeamAngle
      * beamAngularVelocity;
    const pistonAcceleration = crossheadSecondDerivativeByBeamAngle
      * beamAngularVelocity ** 2
      + crossheadDerivativeByBeamAngle * beamAngularAcceleration;
    const inletOpenAmount = smootherStep(
      Math.max(0, pistonVelocity) / nominalPistonSpeed,
    );
    const deliveryOpenAmount = smootherStep(
      Math.max(0, -pistonVelocity) / nominalPistonSpeed,
    );
    return {
      attachmentLocalX,
      beamPin,
      crosshead,
      crossheadDerivativeByBeamAngle,
      crossheadSecondDerivativeByBeamAngle,
      deliveryOpenAmount,
      horizontalOffset,
      inletOpenAmount,
      piston,
      pistonAcceleration,
      pistonVelocity,
      side: side < 0 ? 'left' : 'right',
      sliderX,
      verticalDrop,
    };
  };

  const stateAtInputAngle = (
    inputAngle,
    inputSpeed = inputAngularSpeed,
    inputAcceleration = 0,
  ) => {
    const cycleAngle = THREE.MathUtils.euclideanModulo(inputAngle, FULL_TURN);
    const beamAngle = beamAmplitude * Math.sin(cycleAngle);
    const beamAngularVelocity = beamAmplitude
      * Math.cos(cycleAngle) * inputSpeed;
    const beamAngularAcceleration = beamAmplitude * (
      -Math.sin(cycleAngle) * inputSpeed ** 2
      + Math.cos(cycleAngle) * inputAcceleration
    );
    const pumps = [-1, 1].map((side) => pumpKinematics(
      side,
      beamAngle,
      beamAngularVelocity,
      beamAngularAcceleration,
    ));
    const normalizedBeamSpeed = beamAngularVelocity
      / (beamAmplitude * Math.max(Math.abs(inputSpeed), 1e-12));
    const leftPressAmount = smootherStep(Math.max(0, normalizedBeamSpeed));
    const rightPressAmount = smootherStep(Math.max(0, -normalizedBeamSpeed));
    let activePressSide = 'neither-at-beam-reversal';
    if (leftPressAmount > 1e-12) activePressSide = 'left-end-pressed-down';
    else if (rightPressAmount > 1e-12) {
      activePressSide = 'right-end-pressed-down';
    }
    return {
      activePressSide,
      beamAngle,
      beamAngularAcceleration,
      beamAngularVelocity,
      cycleAngle,
      inputAcceleration,
      inputSpeed,
      leftPressAmount,
      phase: cycleAngle / FULL_TURN,
      pumps,
      rightPressAmount,
      totalDeliveryOpenAmount: pumps.reduce(
        (sum, pump) => sum + pump.deliveryOpenAmount,
        0,
      ),
    };
  };

  // Of the two phases at the engraved angle, start with the operator
  // leaning right over the descending weight as in the plate.
  const sourceInputAngle = -3 * Math.PI / 4;
  const stateAtTime = (time) => stateAtInputAngle(
    inputAngularSpeed * time + sourceInputAngle,
    inputAngularSpeed,
    0,
  );

  const frameMaterial = matte(PALETTE.frame, {
    metalness: 0.17,
    roughness: 0.66,
  });
  const darkMaterial = matte(PALETTE.ink, {
    metalness: 0.24,
    roughness: 0.50,
  });
  const beamMaterial = matte(PALETTE.driver, {
    metalness: 0.12,
    roughness: 0.56,
  });
  const leftPumpMaterial = matte(PALETTE.driven, {
    metalness: 0.12,
    roughness: 0.56,
  });
  const rightPumpMaterial = matte(PALETTE.accent, {
    metalness: 0.12,
    roughness: 0.56,
  });
  const brassMaterial = matte(PALETTE.brass, {
    metalness: 0.18,
    roughness: 0.48,
  });
  const glassMaterial = matte(PALETTE.muted, {
    opacity: 0.24,
    roughness: 0.32,
    side: THREE.DoubleSide,
    transparent: true,
  });
  glassMaterial.depthWrite = false;
  const waterMaterial = matte(PALETTE.fluid, {
    opacity: 0.40,
    roughness: 0.26,
    side: THREE.DoubleSide,
    transparent: true,
  });
  waterMaterial.depthWrite = false;

  const foundation = addRole(new THREE.Mesh(
    new THREE.BoxGeometry(7.0, 0.15, 3.20),
    frameMaterial,
  ), 'fixed-foundation-and-well-edge-under-balance-pumps');
  foundation.position.set(0, groundY + 0.075, 0);
  root.add(foundation);
  const reservoir = addRole(new THREE.Mesh(
    new THREE.BoxGeometry(4.20, 0.52, 2.35),
    waterMaterial,
  ), 'common-water-source-reservoir-for-both-pump-inlets');
  reservoir.position.set(0, reservoirSurfaceY - 0.26, 0);
  root.add(reservoir);
  const reservoirRim = addRole(new THREE.Group(),
    'open-rim-around-common-pump-reservoir');
  root.add(reservoirRim);
  for (const z of [-1.26, 1.26]) {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(4.55, 0.11, 0.13),
      frameMaterial,
    );
    rail.position.set(0, reservoirSurfaceY, z);
    reservoirRim.add(rail);
  }
  for (const x of [-2.21, 2.21]) {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(0.13, 0.11, 2.39),
      frameMaterial,
    );
    rail.position.set(x, reservoirSurfaceY, 0);
    reservoirRim.add(rail);
  }

  const bankTopY = -.10, halfWell = 1.54;
  const frame = balanceFrame(root, frameMaterial, beamPivot, bankTopY);

  const beam = addRole(new THREE.Group(),
    'single-human-worked-balance-beam-driving-both-pumps');
  beam.position.copy(beamPivot);
  root.add(beam);
  const beamBar = new THREE.Mesh(
    new THREE.BoxGeometry(beamHalfLength * 2, 0.14, 0.24),
    beamMaterial,
  );
  beam.add(beamBar);
  const endWeights = [-1, 1].map((side, index) => {
    const weight = addRole(new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 28, 18),
      brassMaterial,
    ), index === 0
      ? 'left-functional-balance-weight'
      : 'right-functional-balance-weight');
    weight.position.x = side * beamHalfLength;
    beam.add(weight);
    return weight;
  });
  const treadMaterials = [beamMaterial.clone(), beamMaterial.clone()];
  const treadPads = [-1, 1].map((side, index) => {
    const tread = addRole(new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.12, 0.62),
      treadMaterials[index],
    ), index === 0
      ? 'left-operator-pressure-pad'
      : 'right-operator-pressure-pad');
    tread.position.set(side * 1.92, 0.11, 0);
    beam.add(tread);
    return tread;
  });
  const attachmentPins = [-1, 1].map((side, index) => {
    const pin = addRole(new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.42, 22),
      brassMaterial,
    ), index === 0
      ? 'left-beam-to-pitman-pin'
      : 'right-beam-to-pitman-pin');
    pin.rotation.x = Math.PI / 2;
    pin.position.x = side * attachmentRadius;
    beam.add(pin);
    return pin;
  });
  const beamAxle = addRole(new THREE.Mesh(
    new THREE.CylinderGeometry(0.17, 0.17, 0.84, 80),
    darkMaterial,
  ), 'fixed-central-balance-beam-pivot-axle');
  beamAxle.rotation.x = Math.PI / 2;
  beamAxle.position.copy(beamPivot);
  beamAxle.position.z = -.25; // through the lug and just proud of the beam
  root.add(beamAxle);

  const makeBranchCurve = (side) => new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * cylinderOffset, cylinderTopY - 0.03, 0),
    new THREE.Vector3(side * cylinderOffset, 0.20, 0),
    new THREE.Vector3(side * 0.34, 0.48, 0),
    new THREE.Vector3(0, 0.62, 0),
  ]);
  const pumpAssemblies = [-1, 1].map((side, index) => {
    const name = side < 0 ? 'left' : 'right';
    const pistonMaterial = index === 0
      ? leftPumpMaterial
      : rightPumpMaterial;
    const cylinder = addRole(new THREE.Mesh(
      new THREE.CylinderGeometry(
        cylinderInnerRadius + 0.045,
        cylinderInnerRadius + 0.045,
        cylinderHeight,
        36,
        1,
        true,
      ),
      glassMaterial,
    ), `${name}-transparent-single-acting-pump-cylinder`);
    cylinder.position.set(
      side * cylinderOffset,
      (cylinderBottomY + cylinderTopY) / 2,
      0,
    );
    root.add(cylinder);
    const piston = addRole(new THREE.Mesh(
      new THREE.CylinderGeometry(pistonRadius, pistonRadius, 0.09, 30),
      pistonMaterial,
    ), `${name}-pump-piston`);
    root.add(piston);
    const pistonRod = addRole(new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.052, 1, 18),
      darkMaterial,
    ), `${name}-vertical-piston-rod`);
    root.add(pistonRod);
    const crosshead = addRole(new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.16, 0.34),
      pistonMaterial,
    ), `${name}-vertical-slider-crosshead`);
    root.add(crosshead);
    const pitman = addRole(new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 1, 18),
      darkMaterial,
    ), `${name}-fixed-length-beam-pitman`);
    root.add(pitman);
    const inletPipe = addRole(new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.50, 22),
      frameMaterial,
    ), `${name}-reservoir-to-cylinder-inlet-pipe`);
    inletPipe.position.set(side * cylinderOffset, -1.27, 0);
    root.add(inletPipe);
    const inletWaterMaterial = waterMaterial.clone();
    const inletWater = addRole(new THREE.Mesh(
      new THREE.CylinderGeometry(0.066, 0.066, 0.46, 18),
      inletWaterMaterial,
    ), `${name}-active-suction-water-column`);
    inletWater.position.copy(inletPipe.position);
    root.add(inletWater);
    const deliveryCurve = makeBranchCurve(side);
    const deliveryPipe = addRole(new THREE.Mesh(
      new THREE.TubeGeometry(deliveryCurve, 36, 0.10, 12, false),
      frameMaterial,
    ), `${name}-cylinder-to-common-outlet-delivery-branch`);
    root.add(deliveryPipe);
    const deliveryWaterMaterial = waterMaterial.clone();
    const deliveryWater = addRole(new THREE.Mesh(
      new THREE.TubeGeometry(deliveryCurve, 36, 0.052, 10, false),
      deliveryWaterMaterial,
    ), `${name}-active-delivery-water-column`);
    root.add(deliveryWater);
    const inletValve = addRole(new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.13, 0.045, 24),
      brassMaterial,
    ), `${name}-functional-inlet-check-disk`);
    inletValve.position.set(side * cylinderOffset, cylinderBottomY + 0.12, 0);
    root.add(inletValve);
    const deliveryValve = addRole(new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.13, 0.045, 24),
      brassMaterial,
    ), `${name}-functional-delivery-check-disk`);
    deliveryValve.position.set(side * cylinderOffset, cylinderTopY + 0.09, 0);
    root.add(deliveryValve);
    return {
      crosshead,
      cylinder,
      deliveryPipe,
      deliveryValve,
      deliveryWater,
      deliveryWaterMaterial,
      index,
      inletPipe,
      inletValve,
      inletWater,
      inletWaterMaterial,
      piston,
      pistonRod,
      pitman,
      side,
    };
  });

  const commonOutlet = addRole(new THREE.Mesh(
    new THREE.CylinderGeometry(0.125, 0.125, 0.72, 24),
    frameMaterial,
  ), 'common-delivery-outlet-fed-alternately-by-two-pumps');
  commonOutlet.position.set(0, 0.96, 0);
  root.add(commonOutlet);
  const commonOutletMaterial = waterMaterial.clone();
  const commonOutletWater = addRole(new THREE.Mesh(
    new THREE.CylinderGeometry(0.066, 0.066, 0.68, 18),
    commonOutletMaterial,
  ), 'pulsating-water-column-in-common-delivery-outlet');
  commonOutletWater.position.copy(commonOutlet.position);
  root.add(commonOutletWater);

  const update = (time) => {
    const state = stateAtTime(time);
    beam.rotation.z = state.beamAngle;
    const pressAmounts = [state.leftPressAmount, state.rightPressAmount];
    treadMaterials.forEach((material, index) => {
      material.color.setHex(
        pressAmounts[index] > 1e-5 ? PALETTE.accent : PALETTE.driver,
      );
    });
    state.pumps.forEach((pumpState, index) => {
      const assembly = pumpAssemblies[index];
      assembly.crosshead.position.copy(pumpState.crosshead);
      assembly.piston.position.copy(pumpState.piston);
      setRodBetween(
        assembly.pitman,
        pumpState.beamPin,
        pumpState.crosshead,
      );
      setRodBetween(
        assembly.pistonRod,
        pumpState.crosshead,
        pumpState.piston,
      );
      assembly.inletValve.position.y = cylinderBottomY + 0.12
        + 0.075 * pumpState.inletOpenAmount;
      assembly.deliveryValve.position.y = cylinderTopY + 0.09
        + 0.075 * pumpState.deliveryOpenAmount;
      // The suction and delivery pipes stand full of water; the pulses are
      // the check disks lifting, not water appearing in the pipes.
      assembly.inletWater.visible = true;
      assembly.deliveryWater.visible = true;
    });
    commonOutletWater.visible = true;
    root.userData.updateWorkingParts?.(state);
    root.userData.updateStreams?.(time);
  };

  const sourceState = stateAtInputAngle(sourceInputAngle);
  const geometry = {
    attachmentRadius,
    beamAmplitude,
    beamHalfLength,
    beamPivot,
    cylinderBottomY,
    cylinderHeight,
    cylinderInnerRadius,
    cylinderOffset,
    cylinderTopY,
    cycleDuration,
    groundY,
    inputAngularSpeed,
    nominalPistonSpeed,
    pistonRadius,
    pistonRodOffset,
    pitmanLength,
    reservoirSurfaceY,
  };
  root.userData = {
    archetype:
      'human-worked-balance-beam-driving-two-reciprocal-single-acting-pumps-with-alternating-check-valves',
    blocks: {
      attachmentPins,
      beam,
      beamAxle,
      beamBar,
      commonOutlet,
      commonOutletWater,
      endWeights,
      foundation,
      ...frame,
      pumpAssemblies,
      reservoir,
      reservoirRim,
      treadPads,
    },
    degreesOfFreedom: {
      beamIsSolePrescribedInput: true,
      independentPrescribedInputs: 1,
      operatingDegreesOfFreedom: 1,
      pumpSlidersIndependent: false,
    },
    dynamics: {
      humanMassForcePumpPressureWaterInertiaLeakageValveImpactAndPipeLossesModeled:
        false,
      operatorModel:
        'The operator bends the knees and shifts weight with each downstroke. Brown supplies neither operator timing nor force, so a smooth harmonic rocking input is prescribed.',
      valveModel:
        'Each ideal inlet check opens only while its piston rises and each delivery check opens only while that piston falls. Quintic opening profiles make both checks seat with zero opening velocity and acceleration at every reversal.',
    },
    fidelity: 'authored',
    geometry,
    mechanism:
      'A person presses alternate ends of one centrally pivoted balance beam. Two symmetric pins on that beam pull fixed-length pitmans connected to vertical crossheads, so one single-acting piston rises while the other falls. The rising pump draws from the common reservoir through its inlet check; the falling pump closes its inlet and discharges through its delivery check into the shared central outlet.',
    motion: {
      cycleDuration,
      inputAngularSpeed,
      motionType:
        'harmonic-human-worked-beam-with-exact-pitman-slider-closure-and-velocity-derived-check-valves',
    },
    sourceAnimation: {
      available: false,
      officialCanvasModelPresent: false,
      officialPageMarksAnimationUnavailable: true,
      sourcePrescribedAbsoluteTiming: false,
      sourcePrescribedNormalizedTiming: false,
    },
    sourcePose: {
      activePressSide: sourceState.activePressSide,
      beamAngle: sourceState.beamAngle,
      crossheadPositions: sourceState.pumps.map(
        ({ crosshead }) => crosshead.clone(),
      ),
      pistonPositions: sourceState.pumps.map(
        ({ piston }) => piston.clone(),
      ),
    },
    sourceReference: {
      brownPlate465: {
        approximateBalanceBeamEndpointsPixels: [[72, 165], [433, 306]],
        approximateCylinderCentersPixels: [[230, 382], [292, 382]],
        approximatePlatformBoundsPixels: [133, 232, 260, 25],
        approximateRockingPivotPixels: [300, 249],
        imageHeight: 525,
        imageWidth: 525,
        measurementUncertaintyPixels: 16,
      },
      constructionEvidence: {
        explicitInBrownDescription: [
          'the mechanism is a pair of balance pumps',
          'the pair works reciprocally',
          'a person presses alternately on opposite ends',
          'both ends belong to one lever or beam',
        ],
        engravingEvidence:
          'Brown shows a long centrally rocking ball-ended beam above two side-by-side pump barrels, two descending rod connections, a common reservoir or well, and two delivery branches meeting at a central outlet.',
        reconstructionDisclosure:
          'Brown gives no beam length, pivot dimensions, attachment radii, pitman lengths, piston stroke, cylinder bore, valve construction, flow direction detail, force or timing. Exact slider-pitman dimensions, a 14-degree harmonic beam stroke, ideal check-valve phases, colors and a 6.2-second cycle are independently engineered.',
      },
      officialPage: movement.sourceUrl,
      plate: 'Brown 1868, Movement 465',
    },
    stateAtInputAngle,
    stateAtTime,
    transmission: {
      pitmanClosure:
        'For each side, the crosshead lies on its fixed vertical slider and at exactly one pitman length below its rotating beam pin.',
      reciprocity:
        'The signed symmetric beam pins make the two piston velocities opposite in sign throughout every non-reversal half-stroke.',
      valves:
        'piston rising: inlet open and delivery seated; piston falling: inlet seated and delivery open; reversal: both seated',
    },
    update,
  };
  root.userData.cameraFitBounds = new THREE.Box3(
    new THREE.Vector3(-3.62, groundY - 0.02, -1.68),
    new THREE.Vector3(3.62, 3.16, 1.68),
  );
  root.userData.cameraDistanceScale = 1.02;
  root.userData.cameraDirection = new THREE.Vector3(4.7, 2.8, 12.4);
  root.userData.groundFloorY = groundY;
  correctBalancePumps(root);
  {
    // Brown sets the pumps in a well between two masonry banks: no
    // foundation slab or rim.
    const bankMaterial = foundation.material;
    foundation.geometry.dispose();
    const banks = [-1, 1].map((side) => {
      const bank = new THREE.BoxGeometry(3.55 - halfWell, bankTopY - groundY, 2.40);
      bank.translate(side * (halfWell + 3.55) / 2, (groundY + bankTopY) / 2, 0);
      return bank.toNonIndexed();
    });
    const merged = banks[0].clone();
    for (const name of Object.keys(merged.attributes)) {
      const a = banks[0].attributes[name], b = banks[1].attributes[name];
      const array = new a.array.constructor(a.array.length + b.array.length);
      array.set(a.array); array.set(b.array, a.array.length);
      merged.setAttribute(name, new THREE.BufferAttribute(array, a.itemSize));
    }
    banks.forEach((bank) => bank.dispose());
    foundation.geometry = merged;
    foundation.material = bankMaterial;
    foundation.position.set(0, 0, 0);
    // The well between the banks holds a translucent body of water from its
    // surface to the well floor, into which both pump inlets dip.
    reservoir.geometry.dispose();
    reservoir.material = waterVolumeMaterial();
    reservoir.renderOrder = 1;
    reservoir.position.set(0, reservoirSurfaceY, 0);
    reservoirRim.visible = false;
  }
  {
    const operator = addBalanceBeamOperator(root, { beam, beamPivot, beamMaterial });
    root.userData.blocks.operator = operator.person;
    root.userData.blocks.handBar = operator.handBar;
    const working = root.userData.updateWorkingParts;
    root.userData.updateWorkingParts = (state) => {
      working?.(state);
      operator.update(state);
    };
    // Include the full head and hand sweep between the beam reversals.
    const bounds = root.userData.cameraFitBounds, point = new THREE.Vector3();
    for (let i = 0; i <= 16; i += 1) {
      update(cycleDuration * i / 16);
      root.updateMatrixWorld(true);
      root.traverseVisible((object) => {
        const position = object.geometry?.attributes.position;
        if (!position) return;
        for (let j = 0; j < position.count; j += 1) {
          bounds.expandByPoint(point.fromBufferAttribute(position, j).applyMatrix4(object.matrixWorld));
        }
      });
    }
    bounds.expandByScalar(.015);
  }
  {
    // The joined delivery is not capped: just above the Y it bends back
    // under the deck and discharges down between the pumps into the well
    // (Brown does not draw where the delivery main goes; the demonstration
    // returns the lifted water to the well, so what the pumps lift arrives).
    const b = root.userData.blocks;
    b.commonOutlet.geometry.dispose();
    b.commonOutlet.geometry = horizontalTurned([[-0.36, 0.19], [-0.36, 0.23], [-0.06, 0.125], [-0.06, 0.072]]);
    const bendTop = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.90, 0.55), new THREE.Vector3(0, 0.96, 0.55), new THREE.Vector3(0, 1.05, 0.52), new THREE.Vector3(0, 1.17, 0.36),
      new THREE.Vector3(0, 1.19, 0.12), new THREE.Vector3(0, 1.12, -0.07), new THREE.Vector3(0, 1.03, -0.12), new THREE.Vector3(0, 0.98, -0.12),
    ]);
    const deliveryBend = addRole(new THREE.Mesh(curvedPipeWall(bendTop, 0.072, 0.125, 64), b.commonOutlet.material),
      'common-delivery-bend-discharging-into-well');
    root.add(deliveryBend);
    b.deliveryBend = deliveryBend;
    b.commonOutletWater.geometry.dispose();
    b.commonOutletWater.removeFromParent();
    b.pumpAssemblies.forEach(({ deliveryWaterMaterial, inletWaterMaterial }) => {
      deliveryWaterMaterial.opacity = 0.5;
      inletWaterMaterial.opacity = 0.5;
    });
    // One continuous column from the Y, up through the whole bend and
    // down into the well. The last length of the spout sets the tangent.
    const mouth = bendTop.getPoint(1);
    const path = joinPaths(
      guidedPath([new THREE.Vector3(0, .62, .55), bendTop.getPoint(0)], {speed: .9, samples: 4}),
      guidedPath(bendTop, {speed: .9, samples: 64}),
      ballisticPath({origin: mouth, velocity: new THREE.Vector3(0, -.9, 0), endY: reservoirSurfaceY, samples: 24}),
    );
    const discharge = addRole(new WaterStream(path, {
      width: .065, widthAxis: new THREE.Vector3(1, 0, 0), radialSegments: 24,
      capEnd: false, cyclePeriod: cycleDuration, streakRate: 2, opacity: .5,
    }),
    'delivered-water-falling-back-into-well');
    const [radius] = discharge.sectionAt(discharge.path.points.length - 1);
    const pool = poly([[-halfWell, -1.2], [halfWell, -1.2], [halfWell, 1.2], [-halfWell, 1.2]]);
    reservoir.geometry = stackedFluidGeometry([{region: pool, y0: groundY - reservoirSurfaceY, y1: 0}], {
      openTop: poly(circle([mouth.x, mouth.z], radius, discharge.options.radialSegments)),
    });
    root.add(discharge);
    b.commonOutletWater = b.deliveryDischarge = discharge;
    root.userData.updateStreams = collectWaterStreams(root);
  }
  markShadows(root);
  foundation.receiveShadow = true;
  reservoir.castShadow = false;
  pumpAssemblies.forEach(({ deliveryWater, inletWater }) => {
    deliveryWater.castShadow = false;
    inletWater.castShadow = false;
  });
  commonOutletWater.castShadow = false;
  update(0);
  return {
    cameraDirection: root.userData.cameraDirection,
    root,
    update,
  };
}

export function createAuthoredBalancePumpMovement(movement) {
  if (movement.id !== 465) return null;
  return applyCutawayFor(balancePumps(movement), movement.id);
}

import { assertReadableTiming } from './helpers/display-timing.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import * as THREE from 'three';
import { createMovementModel } from '../src/simulation/registry.js';

const FULL_TURN = Math.PI * 2;
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const catalog = JSON.parse(await readFile(
  new URL('../src/data/movements.json', import.meta.url),
  'utf8',
));

function near(actual, expected, tolerance, message) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${message}: expected ${expected}, received ${actual}`,
  );
}

function angleNear(actual, expected, tolerance, message) {
  const error = THREE.MathUtils.euclideanModulo(
    actual - expected + Math.PI,
    FULL_TURN,
  ) - Math.PI;
  near(error, 0, tolerance, message);
}

function vectorNear(actual, expected, tolerance, message) {
  near(actual.distanceTo(expected), 0, tolerance, message);
}

function disposeModel(root) {
  const geometries = new Set();
  const materials = new Set();
  root.traverse((object) => {
    if (object.geometry) geometries.add(object.geometry);
    if (Array.isArray(object.material)) {
      object.material.forEach((material) => materials.add(material));
    } else if (object.material) {
      materials.add(object.material);
    }
  });
  geometries.forEach((geometry) => geometry.dispose());
  materials.forEach((material) => material.dispose());
}

test('movement 376 is one internal animal treadwheel with a rigid cage, sixteen treads, one axle, and a walking animal centred on one station', () => {
  const movement = catalog.movements[375];
  const model = createMovementModel(movement);
  const data = model.root.userData;
  const { blocks, degreesOfFreedom } = data;

  assert.equal(movement.id, 376);
  assert.equal(movement.number, '376');
  assert.equal(movement.category, 'Water wheels & turbines');
  assert.equal(
    movement.archetype,
    'interior-animal-treadwheel-weight-drive',
  );
  assert.equal(movement.fidelity, 'authored');
  assert.equal(data.fidelity, 'authored');
  assert.equal(data.archetype, movement.archetype);
  assert.match(data.mechanism, /one-animal-walks-up/);
  assert.match(data.mechanism, /one-horizontal-axis-cage-treadwheel/);
  assert.match(data.mechanism, /gravity-turns/);
  assert.match(data.mechanism, /coaxial-output-shaft/);
  assert.equal(degreesOfFreedom.independentPrescribedInputs, 1);
  assert.equal(degreesOfFreedom.storedEnergyStates, 0);
  assert.match(degreesOfFreedom.input, /animal walking upward/);
  assert.match(degreesOfFreedom.note, /one rigid rotor/);
  assert.match(degreesOfFreedom.note, /gait visualization/);

  // Brown draws no trestle: no bearing, standard, arm or base rail on
  // either side is presented, and the axle ends as plain stubs.
  for (const component of [
    blocks.animal,
    blocks.wheelRotor,
  ]) assert.equal(component.parent, model.root);
  for (const component of [
    ...blocks.fixedBearings,
    ...blocks.baseRails,
    ...blocks.bearingArms,
    ...blocks.supportPosts,
    blocks.wheelIndex,
  ]) assert.equal(component.parent, null);
  for (const component of [
    blocks.axle,
    ...blocks.axialRails,
    ...blocks.radialSpokes,
    ...blocks.sideRings,
    ...blocks.treadBoards,
  ]) assert.equal(component.parent, blocks.wheelRotor);
  for (const component of [
    blocks.face,
    ...blocks.legRoots,
    blocks.tailPivot,
    blocks.torso,
  ]) assert.equal(component.parent, blocks.animal);
  assert.equal(blocks.tail.parent, blocks.tailPivot);
  assert.equal(blocks.treadBoards.length, 16);
  assert.equal(blocks.sideRings.length, 2);
  assert.equal(blocks.radialSpokes.length, 8);
  assert.equal(blocks.axialRails.length, 8);
  assert.equal(blocks.legRoots.length, 4);
  assert.equal(blocks.legs.length, 4);
  assert.equal(blocks.eyes.length, 2);
  blocks.legs.forEach((leg, i) => assert.equal(leg.parent, blocks.legRoots[i]));
  blocks.animal.traverse((part) => assert.ok(part.visible));

  const roles = [];
  const belts = [];
  model.root.traverse((object) => {
    if (object.userData.role) roles.push(object.userData.role);
    if (object.userData.isBelt) belts.push(object);
  });
  assert.deepEqual(belts, []);
  for (const role of [
    'horizontal-axis-cage-wheel-turned-by-animal-weight',
    'internal-tread-board-between-continuous-flange-rings',
    'continuous-inner-tread-flange-ring-joining-boards-to-riveted-band',
    'animal-held-at-one-side-while-walking-up-moving-interior',
    'overhung-output-axle-stub-rigid-with-treadwheel',
  ]) assert.ok(roles.includes(role), role);
  disposeModel(model.root);
});

test('movement 376 preserves Brown\'s operating principle and applications, measured plate, unavailable animation, and gait disclosure', () => {
  const movement = catalog.movements[375];
  const model = createMovementModel(movement);
  const data = model.root.userData;
  const { dynamics, sourceAnimation, sourceReference } = data;
  const plate = sourceReference.brownPlate376;
  const evidence = sourceReference.constructionEvidence;

  assert.equal(movement.sourceUrl, 'https://507movements.com/mm_376.html');
  assert.equal(sourceReference.officialPage, movement.sourceUrl);
  assert.match(movement.description, /Tread-wheel horse-power/);
  assert.match(movement.description, /weight of an animal/);
  assert.match(movement.description, /walk up one side of its interior/);
  assert.match(movement.description, /paddle-wheels of ferry-boats/);
  assert.match(movement.description, /turn-spit dog/);
  assert.equal(sourceAnimation.available, false);
  assert.equal(sourceAnimation.officialCanvasModelPresent, false);
  assert.equal(sourceAnimation.pageMarksAnimationUnavailable, true);
  assert.equal(sourceAnimation.sourcePrescribedTiming, false);
  assert.equal(
    dynamics.sourceSpecifiesDimensionsTimingTreadCountAnimalMassOrLoad,
    false,
  );
  assert.equal(dynamics.idealizations.length, 5);
  assert.match(dynamics.treatment, /gravity torque/);
  assert.match(dynamics.treatment, /analytically/);

  assert.equal(plate.imageWidth, 525);
  assert.equal(plate.imageHeight, 525);
  assert.equal(plate.measurementUncertaintyPixels, 9);
  assert.deepEqual(plate.outerWheelCenter.toArray(), [265, 261]);
  assert.deepEqual(plate.outerWheelTop.toArray(), [265, 26]);
  assert.deepEqual(plate.outerWheelBottom.toArray(), [266, 499]);
  assert.deepEqual(plate.outerWheelLeft.toArray(), [29, 257]);
  assert.deepEqual(plate.outerWheelRight.toArray(), [501, 257]);
  assert.deepEqual(plate.innerWheelLeft.toArray(), [70, 257]);
  assert.deepEqual(plate.innerWheelBottom.toArray(), [269, 457]);
  assert.deepEqual(plate.horseHeadCenter.toArray(), [151, 250]);
  assert.deepEqual(plate.horseTorsoCenter.toArray(), [252, 317]);
  assert.equal(evidence.explicitInBrownDescription.length, 4);
  assert.match(evidence.engravingEvidence, /horse entirely inside/);
  assert.match(evidence.engravingEvidence, /left-hand interior side/);
  assert.match(evidence.reconstructionDisclosure, /sixteen tread boards/);
  assert.match(evidence.reconstructionDisclosure, /not a biomechanical force simulation/);
  disposeModel(model.root);
});

test('movement 376 all sixteen tread boards are equally spaced rigid members with exact circular positions and velocities', () => {
  const model = createMovementModel(catalog.movements[375]);
  const data = model.root.userData;
  const { blocks, geometry, stateAtTime } = data;

  assert.equal(geometry.treadCount, 16);
  near(geometry.treadPitch, FULL_TURN / geometry.treadCount, 0,
    'equal tread pitch');
  assert.deepEqual(blocks.treadBoards.map((board) => board.userData.index),
    Array.from({ length: geometry.treadCount }, (_, index) => index));
  for (let sample = -720; sample <= 1440; sample += 1) {
    const state = stateAtTime(geometry.wheelPeriod * sample / 720);
    assert.equal(state.treads.length, geometry.treadCount);
    for (let index = 0; index < geometry.treadCount; index += 1) {
      const tread = state.treads[index];
      near(tread.angle,
        state.wheelAngle + index * geometry.treadPitch,
        0, `tread ${index} unwrapped angle`);
      near(tread.center.length(), geometry.innerTreadRadius, 3e-16,
        `tread ${index} center radius`);
      vectorNear(tread.center, new THREE.Vector3(
        Math.cos(tread.angle) * geometry.innerTreadRadius,
        Math.sin(tread.angle) * geometry.innerTreadRadius,
        0,
      ), 0, `tread ${index} exact circular position`);
      vectorNear(tread.velocity,
        new THREE.Vector3().crossVectors(
          Z_AXIS.clone().multiplyScalar(state.wheelAngularSpeed),
          tread.center,
        ), 0, `tread ${index} rigid-wheel velocity`);
      const next = state.treads[(index + 1) % geometry.treadCount];
      const separation = THREE.MathUtils.euclideanModulo(
        next.angle - tread.angle,
        FULL_TURN,
      );
      near(separation, geometry.treadPitch, 4e-15,
        `tread ${index} equal angular spacing`);
    }
  }
  disposeModel(model.root);
});

test('movement 376 animal climbing velocity exactly cancels downward tread motion at its fixed left-side station', () => {
  const model = createMovementModel(catalog.movements[375]);
  const data = model.root.userData;
  const { geometry, stateAtTime, transmission } = data;
  const expectedStation = new THREE.Vector3(
    Math.cos(geometry.animalStationAngle) * geometry.innerTreadRadius,
    Math.sin(geometry.animalStationAngle) * geometry.innerTreadRadius,
    0,
  );

  vectorNear(geometry.animalStationPoint, expectedStation, 0,
    'animal station on inner tread circle');
  assert.ok(geometry.animalStationPoint.x < 0,
    'animal stands on left side');
  assert.ok(geometry.animalStationPoint.y < 0,
    'animal stands below axle');
  assert.match(transmission.meanNoDriftLaw, /equal and opposite/);
  for (let sample = -900; sample <= 1800; sample += 1) {
    const state = stateAtTime(geometry.wheelPeriod * sample / 900);
    near(state.surfaceVelocityAtAnimal.length(),
      geometry.innerTreadRadius * state.wheelAngularSpeed,
      5e-16, 'interior tread speed');
    near(state.relativeClimbVelocity.length(),
      transmission.animalRelativeClimbSpeed, 5e-16,
      'animal climb speed relative to wheel');
    vectorNear(state.relativeClimbVelocity,
      state.surfaceVelocityAtAnimal.clone().negate(), 0,
      'relative climb opposes moving tread');
    near(state.netAnimalWorldVelocity.length(), 0, 0,
      'mean animal world position has zero drift');
    near(state.treadPassingFrequency,
      transmission.treadPassingFrequency, 0,
      'tread passing rate');
  }
  disposeModel(model.root);
});

test('movement 376 off-center animal weight gives the correct positive wheel torque and steady output power', () => {
  const model = createMovementModel(catalog.movements[375]);
  const data = model.root.userData;
  const { geometry, stateAtTime, transmission } = data;
  const state = stateAtTime(1.23);
  const crossProduct = state.animalCenterOfMass.clone()
    .cross(state.animalWeight);

  vectorNear(state.animalCenterOfMass,
    geometry.animalCenterOfMass, 0,
    'fixed animal center of mass');
  assert.ok(state.animalCenterOfMass.x < 0);
  assert.ok(state.animalWeight.y < 0);
  near(state.animalWeightTorque, crossProduct.z, 0,
    'weight moment cross product');
  assert.ok(state.animalWeightTorque > 0,
    'left-side weight drives positive wheel rotation');
  near(state.outputPower,
    state.animalWeightTorque * state.wheelAngularSpeed,
    0, 'steady torque-times-speed output power');
  near(transmission.outputTorque, state.animalWeightTorque, 0,
    'published output torque');
  near(transmission.outputPower, state.outputPower, 0,
    'published output power');
  assert.match(transmission.weightTorqueLaw, /cross product/);
  model.update(1.23, 0.016);
  near(data.weightDrive.torque, state.animalWeightTorque, 0,
    'renderer publishes weight torque');
  near(data.weightDrive.outputPower, state.outputPower, 0,
    'renderer publishes output power');
  disposeModel(model.root);
});

test('movement 376 four-leg gait is four-beat, continuously supported, and derivative-consistent', () => {
  const model = createMovementModel(catalog.movements[375]);
  const data = model.root.userData;
  const { geometry, stateAtTime } = data;
  const step = 1e-6;

  assert.equal(geometry.gaitCyclesPerWheelTurn, 8);
  assert.deepEqual(geometry.legPhaseOffsets,
    [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2]);
  const strikes = [];
  for (let sample = 0; sample <= 320; sample += 1) {
    const time = geometry.wheelPeriod * sample / 320 + 0.002;
    const state = stateAtTime(time);
    const before = stateAtTime(time - step);
    const after = stateAtTime(time + step);
    assert.equal(state.legStates.length, 4);
    const support = state.legStates.filter(leg => leg.planted).length;
    assert.ok(support === 2 || support === 3);
    const previous = stateAtTime(time - geometry.wheelPeriod / 320);
    for (let index = 0; index < 4; index += 1) {
      const leg = state.legStates[index];
      if (leg.planted && !previous.legStates[index].planted) strikes.push(index);
      assert.ok(leg.lowerAngle * (index % 2 ? -1 : 1) > 0);
      const numericalUpperRate = (
        after.legStates[index].upperAngle
          - before.legStates[index].upperAngle
      ) / (2 * step);
      const numericalLowerRate = (
        after.legStates[index].lowerAngle
          - before.legStates[index].lowerAngle
      ) / (2 * step);
      near(numericalUpperRate, leg.upperAngularSpeed, 3e-7,
        `leg ${index} upper analytic derivative`);
      near(numericalLowerRate, leg.lowerAngularSpeed, 3e-7,
        `leg ${index} lower analytic derivative`);
    }
  }
  assert.deepEqual(strikes, Array.from({ length: 8 }, () => [3, 2, 1, 0]).flat());
  disposeModel(model.root);
});

test('376 all four hoof surfaces plant on finite boards without slipping and the tail clears the wheel', () => {
  const model = createMovementModel(catalog.movements[375]);
  const { blocks, geometry, treadChannel } = model.root.userData;
  const board = blocks.treadBoards[0].geometry;
  board.computeBoundingBox();
  const bounds = board.boundingBox;
  const radius = geometry.innerTreadRadius - bounds.max.y;
  const point = new THREE.Vector3();
  const seen = blocks.legs.map(() => new Set());
  const local = new THREE.Matrix4();
  let minGap = Infinity, maxDrift = 0, maxTailRadius = 0;
  for (let step = 0; step <= 800; ++step) {
    model.update(step / 800 * geometry.wheelPeriod);
    model.root.updateMatrixWorld(true);
    const state = model.root.userData.currentState;
    for (const part of [blocks.tail, blocks.torso, ...blocks.legs]) {
      const p = part.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        point.fromBufferAttribute(p, i).applyMatrix4(part.matrixWorld);
        assert.ok(Math.abs(point.z) < treadChannel.cheekInnerZ, 'inside the flanges');
        const r2 = point.x ** 2 + point.y ** 2;
        if (part === blocks.tail) maxTailRadius = Math.max(maxTailRadius, Math.sqrt(r2));
        if (r2 < (radius - 0.002) ** 2) continue;
        // The nearest board in angle has the largest outward projection.
        // Check even its infinite face plane. All other boards lie farther
        // away, so the entire triangle between the vertices is safe too.
        const a = Math.atan2(point.y, point.x) - state.wheelAngle;
        const delta = a - Math.round(a / geometry.treadPitch) * geometry.treadPitch;
        minGap = Math.min(minGap, radius - Math.sqrt(r2) * Math.cos(delta));
      }
    }
    for (const { planted, index, treadIndex } of state.legStates) {
      if (!planted) continue;
      seen[index].add(treadIndex);
      const leg = blocks.legs[index];
      const rest = leg.geometry.userData.restPositions;
      const p = leg.geometry.attributes.position;
      local.copy(blocks.treadBoards[treadIndex].matrixWorld).invert().multiply(leg.matrixWorld);
      let solePoints = 0;
      for (let i = 0; i < p.count; i++) {
        if (rest[i * 3 + 1] > -0.85999) continue;
        solePoints++;
        point.fromBufferAttribute(p, i).applyMatrix4(local);
        assert.ok(Math.abs(point.x) < bounds.max.x && Math.abs(point.z) < bounds.max.z);
        // Compare each baked perimeter vertex to its own fixed tread coordinates.
        const x = rest[i * 3] + 0.073 + (index % 2 ? 0.079 : -0.030);
        const z = rest[i * 3 + 2] + (index < 2 ? 0.17 : -0.17);
        maxDrift = Math.max(maxDrift, Math.abs(point.y - bounds.max.y - 0.0015),
          Math.abs(point.x - x), Math.abs(point.z - z));
      }
      assert.ok(solePoints >= 32, 'full perimeter of the actual hoof sole');
    }
  }
  for (const boards of seen) assert.equal(boards.size, 8);
  assert.ok(maxDrift < 2e-6, `stance drift ${maxDrift}`);
  assert.ok(minGap > 0.00149 && minGap < 0.00151, `nearest tread gap ${minGap}`);
  assert.ok(maxTailRadius < radius - 0.03, `tail reaches ${maxTailRadius}`);
  disposeModel(model.root);
});

test('376 hoof recovery meets each board at matching speed, including when scrubbing backwards', () => {
  const model = createMovementModel(catalog.movements[375]);
  const { stateAtTime, geometry } = model.root.userData;
  const stride = geometry.wheelPeriod / geometry.gaitCyclesPerWheelTurn;
  const dt = 1e-7;
  for (const leg of stateAtTime(0).legStates) {
    const at = t => stateAtTime(t).legStates[leg.index];
    for (const edge of [0, 0.58, 1, 1.58]) {
      const time = stride * (edge - leg.phase / FULL_TURN);
      const before = at(time - dt), after = at(time + dt), centre = at(time);
      const incoming = centre.sole.clone().sub(before.sole).divideScalar(dt);
      const outgoing = after.sole.clone().sub(centre.sole).divideScalar(dt);
      assert.ok(incoming.distanceTo(outgoing) < 1e-5);
      for (const key of ['upperAngularSpeed', 'lowerAngularSpeed']) {
        near(before[key], after[key], 0.001, key);
      }
      for (const key of ['footAngle', 'pasternAngle']) {
        near((after[key] - centre[key]) / dt, (centre[key] - before[key]) / dt, 0.0002, key);
      }
    }
  }
  disposeModel(model.root);
});

test('movement 376 renderer follows the weight shifts, wheel, tread boards, leg joints and tail', () => {
  const model = createMovementModel(catalog.movements[375]);
  const data = model.root.userData;
  const { blocks, geometry, stateAtTime } = data;
  const animalPosition = blocks.animal.position.clone();
  let excursion = 0;
  const bearingPositions = blocks.fixedBearings.map(
    (bearing) => bearing.position.clone(),
  );

  for (let frame = 0; frame <= 720; frame += 1) {
    const time = geometry.wheelPeriod * 2 * frame / 720;
    const expected = stateAtTime(time);
    model.update(time, 0.016);
    near(blocks.wheelRotor.rotation.z, expected.wheelAngle, 0,
      'rendered wheel angle');
    for (let index = 0; index < 4; index += 1) {
      near(blocks.legRoots[index].rotation.z,
        expected.legStates[index].upperAngle, 0,
        `rendered upper leg ${index}`);
      near(blocks.legRoots[index].position.x, expected.legStates[index].rootX, 0,
        `rendered shoulder or stifle ${index}`);
    }
    near(blocks.tailPivot.rotation.z, expected.tailAngle, 0,
      'rendered smooth tail angle');
    vectorNear(blocks.animal.position,
      new THREE.Vector3(expected.bodyX, expected.bodyY, expected.bodyZ), 0, 'weight shift');
    near(blocks.animal.rotation.z, expected.bodyTilt, 0, 'body pitch');
    near(blocks.face.rotation.z, expected.neckAngle, 0, 'head follows neck');
    excursion = Math.max(excursion, animalPosition.distanceTo(blocks.animal.position));
    for (let index = 0; index < blocks.fixedBearings.length; index += 1) {
      vectorNear(blocks.fixedBearings[index].position,
        bearingPositions[index], 0,
        `bearing ${index} remains fixed`);
    }
    blocks.wheelRotor.updateMatrixWorld(true);
    for (let index = 0; index < geometry.treadCount; index += 1) {
      const renderedCenter = blocks.treadBoards[index]
        .getWorldPosition(new THREE.Vector3());
      vectorNear(renderedCenter, expected.treads[index].center,
        4e-15, `rendered tread ${index} center`);
    }
  }
  assert.ok(excursion > 0.03 && excursion < 0.06);
  vectorNear(blocks.animal.position, animalPosition, 1e-12, 'walking station closes');
  disposeModel(model.root);
});

test('movement 376 closes one wheel turn and eight gait cycles before movement 507 remains the next authored draft', () => {
  const movement = catalog.movements[375];
  const model = createMovementModel(movement);
  const data = model.root.userData;
  const { geometry, stateAtTime, timeline } = data;
  const start = stateAtTime(0);
  const closure = stateAtTime(geometry.wheelPeriod);

  near(closure.wheelAngle - start.wheelAngle, FULL_TURN, 0,
    'one unwrapped wheel turn');
  near(closure.gaitPhase - start.gaitPhase,
    geometry.gaitCyclesPerWheelTurn * FULL_TURN, 0,
    'eight unwrapped gait cycles');
  angleNear(closure.wheelAngle, start.wheelAngle, 0,
    'wheel index closes');
  angleNear(closure.tailAngle, start.tailAngle, 0,
    'tail pose closes');
  for (let index = 0; index < 4; index += 1) {
    angleNear(closure.legStates[index].upperAngle,
      start.legStates[index].upperAngle, 2e-15,
      `upper leg ${index} closes`);
    angleNear(closure.legStates[index].lowerAngle,
      start.legStates[index].lowerAngle, 2e-15,
      `lower leg ${index} closes`);
  }
  for (let index = 0; index < geometry.treadCount; index += 1) {
    vectorNear(closure.treads[index].center,
      start.treads[index].center, 4e-15,
      `tread ${index} closes`);
  }
  assert.equal(timeline.demonstrationPeriod, geometry.wheelPeriod);
  assert.equal(data.animationTiming.authoredCyclePeriod,
    geometry.wheelPeriod);
  assert.ok(data.animationTiming.displayCycleDuration >= 12);
  assertReadableTiming(data.animationTiming);
  assert.ok(data.cameraFitBounds instanceof THREE.Box3);
  assert.ok(Number.isFinite(data.groundFloorY));

  const movement507 = catalog.movements[506];
  const model507 = createMovementModel(movement507);
  assert.equal(movement507.id, 507);
  assert.equal(movement507.fidelity, 'authored');
  assert.equal(catalog.movements[506].archetype, 'carrier-driven-25000-to-1-slow-bevel-output-compound-planetary');
  assert.equal(model507.root.userData.fidelity, 'authored');
  disposeModel(model.root);
  disposeModel(model507.root);
});

function p89Box(model, role) {
  const found = [];
  model.root.traverse((object) => { if (object.isMesh && object.userData.role === role) found.push(object); });
  assert.ok(found.length > 0, role);
  return found.map((mesh) => new THREE.Box3().setFromObject(mesh));
}

test('376 axle bosses sit 0.005 inside both faces of the chord bars', () => {
  const model = createMovementModel(catalog.movements[375]);
  model.update(0); model.root.updateMatrixWorld(true);
  const bars = p89Box(model, 'radial-cage-wheel-side-spoke');
  const bosses = p89Box(model, 'axle-boss-joining-output-axle-to-lattice-bars');
  assert.equal(bosses.length, 2);
  for (const boss of bosses) {
    const side = bars.filter((bar) => bar.min.z < boss.max.z && bar.max.z > boss.min.z);
    assert.equal(side.length, 4);
    for (const bar of side) {
      assert.ok(Math.abs(boss.min.z - bar.min.z - 0.005) < 1e-4, `${boss.min.z} ${bar.min.z}`);
      assert.ok(Math.abs(bar.max.z - boss.max.z - 0.005) < 1e-4, `${boss.max.z} ${bar.max.z}`);
    }
  }
});

test('376 output axle is one overhung stub from the near boss, clear of the horse (p96)', () => {
  const model = createMovementModel(catalog.movements[375]);
  const { blocks, axleStub } = model.root.userData;
  for (let i = 0; i <= 16; i += 1) {
    model.update(i / 4);
    model.root.updateMatrixWorld(true);
    const axle = new THREE.Box3().setFromObject(blocks.axle);
    const [rear, near] = blocks.axleBosses.map((boss) => new THREE.Box3().setFromObject(boss));
    assert.ok(axle.min.z > near.min.z && axle.min.z < near.max.z, 'stub starts inside the near boss');
    assert.ok(axle.max.z > near.max.z + 0.4, 'stub stands out of the near boss');
    assert.ok(rear.max.z < 0, 'rear boss is on the far face');
    model.root.traverse((object) => {
      if (!object.isMesh || !object.visible) return;
      let role = '';
      for (let o = object; o && !role; o = o.parent) role = o.userData.role ?? '';
      if (!/horse|animal|hoof|tail|ear|eye|muzzle|leg/.test(role)) return;
      const box = new THREE.Box3().setFromObject(object);
      assert.ok(box.max.z < axleStub.innerZ - 0.1, `${role} clear of the stub`);
    });
  }
  disposeModel(model.root);
});

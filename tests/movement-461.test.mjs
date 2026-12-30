import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import * as THREE from 'three';
import { createMovementModel } from '../src/simulation/registry.js';
import { solidSurface } from './helpers/solid-surface.mjs';

const catalog = JSON.parse(await readFile(
  new URL('../src/data/movements.json', import.meta.url),
  'utf8',
));

const ARCHETYPE =
  'rigid-serpentine-swinging-gutter-with-bottom-scoop-top-outlet-and-one-way-flap-boxes';
const FULL_TURN = Math.PI * 2;

function near(actual, expected, tolerance, message) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${message}: expected ${expected}, received ${actual}`,
  );
}

function disposeModel(root) {
  const geometries = new Set();
  const materials = new Set();
  root.traverse((object) => {
    if (object.geometry) geometries.add(object.geometry);
    for (const material of [].concat(object.material ?? [])) materials.add(material);
  });
  geometries.forEach((geometry) => geometry.dispose());
  materials.forEach((material) => material.dispose());
}

function withModel(run) {
  const model = createMovementModel(catalog.movements[460]);
  try {
    run(model, model.root.userData);
  } finally {
    disposeModel(model.root);
  }
}

test('movement 461 is Brown\'s lattice: six horizontals, six parallel diagonals, six right and five left boxes, two serpentines', () => withModel((model, data) => {
  const movement = catalog.movements[460];
  const { blocks, geometry } = data;
  assert.equal(movement.id, 461);
  assert.equal(movement.archetype, ARCHETYPE);
  assert.equal(data.archetype, ARCHETYPE);
  assert.equal(data.fidelity, 'authored');
  assert.equal(geometry.rowLevels.length, 6);
  assert.equal(geometry.rightBoxes.length, 6);
  assert.equal(geometry.leftBoxes.length, 5);
  assert.equal(geometry.valveCount, 10);
  assert.equal(blocks.flaps.length, 10);
  assert.equal(geometry.paths.length, 2);
  // Every diagonal is parallel and joins a left box to the right box two rows up.
  for (let k = 0; k < 4; k += 1) {
    const delta = geometry.rightBoxes[k + 2].clone().sub(geometry.leftBoxes[k]);
    near(delta.x, geometry.diagonal.x, 1e-12, `diagonal ${k} x`);
    near(delta.y, geometry.diagonal.y, 1e-12, `diagonal ${k} y`);
  }
  const lowest = geometry.rightBoxes[1].clone().sub(geometry.lowerMouth);
  near(lowest.x, geometry.diagonal.x, 1e-12, 'lowest diagonal rises from the pool at the same slant');
  near(Math.atan2(geometry.diagonal.y, geometry.diagonal.x) * 180 / Math.PI, 35.6, 0.5, 'diagonal slant');
  // Like every other crossing, the last two runs remain in separate layers.
  const [odd, even] = geometry.paths;
  assert.ok(odd.points.at(-1).equals(geometry.topOutlet));
  assert.ok(even.points.at(-1).equals(geometry.freeTop));
  assert.equal(odd.layers.at(-1), 'front');
  assert.equal(even.layers.at(-1), 'back');
  assert.ok(odd.points[0].equals(geometry.lowerMouth));
  assert.ok(even.points[0].equals(geometry.scoopMouth));
  for (const path of geometry.paths) {
    path.lengths.forEach((length, i) => {
      const horizontal = Math.abs(path.points[i + 1].y - path.points[i].y) < 1e-12;
      if (path.layers[i] === 'front') assert.ok(horizontal || Math.abs(path.points[i + 1].x - path.points[i].x) < 1e-12, 'front layer is horizontals and elbow stubs');
      else near(Math.atan2(path.points[i + 1].y - path.points[i].y, path.points[i + 1].x - path.points[i].x),
        Math.atan2(geometry.diagonal.y, geometry.diagonal.x), 1e-9, 'back layer is the parallel diagonals');
      assert.ok(length > 0);
    });
  }
  assert.ok(geometry.layers.back.z1 < geometry.layers.front.z0, 'diagonals pass behind the horizontals');
  assert.equal(blocks.posts.length, 2);
}));

test('movement 461 flaps close the whole bore against a seat rib and pocketed hinge, and open only toward their box', () => withModel((model, data) => {
  const { blocks, geometry } = data;
  const walls = { back: solidSurface(blocks.conduit.backWalls.geometry), front: solidSurface(blocks.conduit.frontWalls.geometry) };
  geometry.flapFrames.forEach((frame, index) => {
    const { flap, mount } = blocks.flaps[index];
    const { z0, z1 } = geometry.layers[frame.layer];
    const box = new THREE.Box3().setFromBufferAttribute(flap.geometry.attributes.position);
    // Spans the full depth of its pipe layer and, from the hinge, all but a
    // clearance of the bore width.
    near(box.min.z, z0 + 0.002, 1e-6, `flap ${index} back edge`);
    near(box.max.z, z1 - 0.002, 1e-6, `flap ${index} front edge`);
    near(box.max.y - box.min.y, geometry.boreHalfWidth * 2 - geometry.flapClearance + 0.026, 1e-6, `flap ${index} reach plus hinge boss`);
    // Seat rib material lies just upstream of the closed flap near the lower
    // wall; the closed flap's face is clear of it.
    const surface = walls[frame.layer];
    const z = (z0 + z1) / 2;
    const ribPoint = frame.seatCentre.clone()
      .addScaledVector(frame.direction, -geometry.flapThickness / 2 - 0.015)
      .addScaledVector(frame.up, -geometry.boreHalfWidth + 0.01).setZ(z);
    assert.ok(surface.inside(ribPoint), `flap ${index} seat rib`);
    const passage = frame.seatCentre.clone().addScaledVector(frame.direction, -geometry.flapThickness / 2 - 0.015).setZ(z);
    assert.ok(!surface.inside(passage), `flap ${index} bore open upstream of the rib`);
    // Hinge boss turns in a pocket cut into the upper wall.
    assert.ok(!surface.inside(frame.hinge.clone().setZ(z)), `flap ${index} hinge pocket`);
    assert.equal(mount.position.distanceTo(frame.hinge), 0);
  });
  for (let sample = 0; sample < 2000; sample += 1) {
    const state = data.stateAtInputAngle(FULL_TURN * sample / 2000);
    state.valveOpenAmounts.forEach((amount, index) => {
      assert.ok(amount >= 0 && amount <= 1);
      if (amount > 0) assert.equal(geometry.flapFrames[index].openHalf, state.half, `flap ${index} opens only on its half`);
      near(state.flapAngles[index], geometry.maximumFlapAngle * amount, 1e-15, `flap ${index} angle`);
    });
  }
  for (const angle of [0, Math.PI, FULL_TURN]) {
    const state = data.stateAtInputAngle(angle);
    assert.ok(state.valveOpenAmounts.every((amount) => amount === 0), 'all flaps seated at each neutral crossing');
    assert.ok(state.valveOpenRates.every((rate) => rate === 0));
  }
}));

test('movement 461 scoops under water and conserves the charge in each path including the water in transit', () => withModel((model, data) => {
  const { cycleDuration, charge, channels, boxes } = data.geometry;
  const initial = data.stateAtTime(0);
  let last = initial;
  for (let i = 1; i < 2400; i++) {
    const state = data.stateAtTime(cycleDuration * i / 2400);
    state.serpentines.forEach(({inventory, poured, scooped}, path) => {
      near(inventory + poured - scooped, initial.serpentines[path].inventory, 1e-10, 'path inventory');
      const previous = last.serpentines[path];
      if (scooped > previous.scooped) {
        assert.ok((path ? state.scoopImmersion : state.lowerMouthImmersion) > 0, 'wet intake');
      }
      if (poured > previous.poured) assert.equal(path, state.half, 'discharge stroke');
    });
    state.boxVolumes.forEach((v, k) => {
      assert.ok(v >= boxes[k].sump - 1e-10 && v <= boxes[k].capacity + 1e-10, 'neither a dry nor overfull box');
    });
    state.transfers.forEach(({ volume, delivered, released }, k) => {
      const run = channels[k];
      if (run.from !== null) near(volume, released - delivered, 1e-12, 'run balance');
      assert.ok(volume >= -1e-12 && volume <= charge + 1e-12);
    });
    last = state;
  }
  for (const { poured, scooped } of last.serpentines) {
    near(poured, charge, 1e-12, 'one full discharge');
    near(scooped, charge, 1e-12, 'one full pickup');
  }
}));

test('movement 461 all twelve runs carry water downhill and only past lifted checks', () => withModel((model, data) => {
  const { channels, flapFrames } = data.geometry;
  assert.equal(channels.length, 12);
  const seen = new Set();
  for (let i = 0; i <= 1200; i++) {
    const state = data.stateAtInputAngle(FULL_TURN * i / 1200);
    const up = new THREE.Vector3(Math.sin(state.swingAngle), Math.cos(state.swingAngle), 0);
    state.valveOpenAmounts.forEach((amount, k) => {
      if (amount > 0) assert.ok(flapFrames[k].direction.dot(up) < 0, 'inlet tips down before check lifts');
    });
    state.transfers.forEach(({volume, head}, k) => {
      const run = channels[k];
      if (volume < 1e-9 || head <= run.initial || run.half !== state.half) return;
      seen.add(k);
      assert.ok(run.direction.dot(up) < -0.1, 'gravity drives the run, including the rear diagonals');
      flapFrames.forEach((frame, j) => {
        if (frame.path === run.path && frame.openHalf === run.half) {
          near(state.valveOpenAmounts[j], 1, 1e-10, 'fully open check');
        }
      });
    });
  }
  assert.equal(seen.size, 12);
}));

// Integrate z times the signed projected area of the two cut faces. This
// includes the falling water in the receiver. Open ports need no caps.
function waterVolume(mesh) {
  const {attributes: {position}, drawRange} = mesh.geometry;
  const a = new THREE.Vector3(), b = a.clone(), c = a.clone();
  let volume = 0;
  for (let i = 0; i < drawRange.count; i += 3) {
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1).sub(a);
    c.fromBufferAttribute(position, i + 2).sub(a);
    volume += a.z * (b.x * c.y - b.y * c.x) / 2;
  }
  return volume;
}

test('movement 461 the eleven actual box meshes fill and drain with horizontal surfaces', () => withModel((model, data) => {
  const { blocks: b, geometry: g } = data;
  assert.equal(b.boxWater.length, 11);
  assert.equal(b.channelWater.length, 12);
  const wet = [...b.boxWater, ...b.channelWater];
  const snapshot = () => wet.map(({geometry: geo}) => geo.attributes.position.array.slice(0, 3 * geo.drawRange.count));
  model.update(0);
  const start = snapshot();
  const v = new THREE.Vector3();
  for (let sample = 0; sample <= 480; sample++) {
    const time = g.cycleDuration * sample / 480;
    const state = data.stateAtTime(time);
    model.update(time);
    model.root.updateMatrixWorld(true);
    b.boxWater.forEach((mesh, i) => {
      const volume = waterVolume(mesh), box = g.boxes[i];
      near(volume, state.boxVolumes[i], 5e-7, 'drawn receiver volume');
      if (sample % 240 === 0) {
        const full = (i < 6) === (sample !== 240);
        assert.ok(full ? volume > 0.7 * box.capacity : volume < 0.3 * box.capacity, 'box actually fills and drains');
      }
      const {attributes: {position, normal}, drawRange} = mesh.geometry;
      const level = mesh.userData.waterSurface.levels.x;
      let surface = false;
      for (let j = 0; j < drawRange.count; j++) {
        v.fromBufferAttribute(position, j);
        assert.ok(Math.abs(v.x) <= box.hx + 1e-6 && Math.abs(v.y) <= box.hy + 1e-6, 'inside walls');
        if (Math.abs(v.applyMatrix4(mesh.matrixWorld).y - level) < 1e-6 &&
            v.fromBufferAttribute(normal, j).transformDirection(mesh.matrixWorld).y > 0.999999) surface = true;
      }
      if (state.boxVolumes[i] >= box.capacity - 1e-10) {
        assert.equal(i, 0);
        near(level, g.reservoirSurfaceY, 1e-8, 'immersed opening shares the reservoir surface');
        assert.ok(!surface, 'no second free surface inside the flooded scoop');
      } else assert.ok(surface, 'exposed level surface on the rendered box');
    });
    b.channelWater.forEach((mesh, i) => {
      near(waterVolume(mesh), state.transfers[i].volume, 0.007 * g.charge, 'tapered run within 0.7% of a charge');
    });
  }
  assert.deepEqual(snapshot(), start, 'all active surfaces repeat after one cycle');
}));

test('movement 461 the open scoop floods on immersion, then sheds only the excess over its lip', () => withModel((model, data) => {
  const { geometry: g, blocks: b } = data;
  const box = g.boxes[0];
  let previous = box.sump, flooded = 0, returning = 0;
  for (let i = 500; i < 1000; i++) {
    const t = g.cycleDuration * i / 1000, state = data.stateAtTime(t);
    model.update(t);
    const a = Math.sin(state.swingAngle), c = Math.cos(state.swingAngle);
    const top = g.gutterPivot.y + box.centre.x * a + box.centre.y * c + box.hx * Math.abs(a) + box.hy * c;
    const v = waterVolume(b.boxWater[0]);
    if (top <= g.reservoirSurfaceY) {
      near(v, box.capacity, 1e-7, 'no air pocket in submerged scoop');
      flooded++;
    }
    if (v < previous - 1e-7) {
      assert.ok(i > 750 && state.scoopImmersion > -0.02);
      if (state.scoopImmersion > 0) near(b.boxWater[0].userData.waterSurface.levels.x, g.reservoirSurfaceY, 1e-7, 'open waterline');
      returning++;
    }
    if (state.scoopImmersion <= 0) near(v, box.sump + (i < 750 ? 0 : g.charge), 1e-7, 'dry lip retains the load');
    previous = v;
  }
  assert.ok(flooded > 380 && returning > 5);
  near(data.stateAtTime(0.76 * g.cycleDuration).boxVolumes[1], g.boxes[1].sump + g.charge, 1e-7, 'first check has delivered by the return');
}));

test('movement 461 both moving outlets pour outwards and the wet rims match the rectangular jets', () => withModel((model, data) => {
  const { blocks, geometry: g } = data;
  const seen = [0, 0];
  for (let sample = 0; sample <= 480; sample++) {
    const time = g.cycleDuration * sample / 480;
    model.update(time);
    blocks.dischargeJets.forEach((jet, index) => {
      if (!jet.visible) return;
      seen[index]++;
      const run = g.channels[index ? 11 : 5];
      const p = jet.geometry.attributes.position;
      const theta = blocks.swingingGutter.rotation.z;
      const mouth = index ? g.freeTop : g.topOutlet;
      const tip = run.stations.at(-1);
      const normal = tip.high.clone().sub(tip.low).normalize();
      const [start, end] = g.dischargeWindows[index];
      assert.ok(time >= start && time <= end + 0.30);
      let min = Infinity, max = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let k = 0; k < p.count; k++) {
        const v = new THREE.Vector3().fromBufferAttribute(p, k).sub(g.gutterPivot)
          .applyAxisAngle(new THREE.Vector3(0, 0, 1), -theta);
        const distance = v.clone().sub(mouth).dot(run.direction);
        assert.ok(distance > -1e-5, 'spray stays beyond the moving lip');
        if (Math.abs(distance) > 1e-5) continue;
        const height = v.sub(tip.low).dot(normal);
        min = Math.min(min, height); max = Math.max(max, height);
        z0 = Math.min(z0, v.z); z1 = Math.max(z1, v.z);
      }
      if (time <= end) {
        near(min, 0, 1e-5, 'jet reaches the pipe floor');
        assert.ok(max <= tip.high.distanceTo(tip.low) + 1e-5);
        near(z0, run.z0, 1e-5, 'back lip');
        near(z1, run.z1, 1e-5, 'front lip');
      }
    });
  }
  assert.ok(seen.every(n => n > 0));
}));

test('movement 461 lattice is one rigid pendulum about the fixed axis', () => withModel((model, data) => {
  const { blocks, geometry } = data;
  const fixed = [blocks.pivotAxle, blocks.reservoir, ...blocks.posts];
  const before = fixed.map((object) => object.position.clone());
  for (const phase of [0, 0.25, 0.5, 0.75, 1]) {
    const state = data.stateAtTime(geometry.cycleDuration * phase);
    model.update(geometry.cycleDuration * phase);
    near(blocks.swingingGutter.rotation.z, state.swingAngle, 0, `swing at ${phase}`);
    fixed.forEach((object, index) => assert.equal(object.position.distanceTo(before[index]), 0));
  }
  const step = 1e-6;
  for (const angle of [0.34, 1.18, 2.77, 4.13, 5.62]) {
    const a = data.stateAtInputAngle(angle - step), b = data.stateAtInputAngle(angle + step), s = data.stateAtInputAngle(angle);
    near(s.swingAngularSpeed, (b.swingAngle - a.swingAngle) * geometry.inputAngularSpeed / (2 * step), 1e-9, 'swing speed');
  }
  near(data.stateAtInputAngle(0).swingAngle, 0, 0, 'plate pose is the neutral lattice');
}));

test('movement 461 has finite render bounds and movement 507 remains the next authored frontier', () => {
  const movement461 = catalog.movements[460];
  const movement507 = catalog.movements[506];
  const model461 = createMovementModel(movement461);
  const model507 = createMovementModel(movement507);
  model461.root.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model461.root);
  for (const value of [bounds.min.x, bounds.min.y, bounds.min.z,
    bounds.max.x, bounds.max.y, bounds.max.z]) assert.ok(Number.isFinite(value));
  assert.equal(movement461.fidelity, 'authored');
  assert.equal(movement507.id, 507);
  assert.equal(movement507.fidelity, 'authored');
  assert.equal(model507.root.userData.fidelity, 'authored');
  assert.notEqual(model507.root.userData.archetype, ARCHETYPE);
  disposeModel(model461.root);
  disposeModel(model507.root);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createAuthoredPlateEscapementMovement as plate } from '../src/simulation/authored-plate-escapements.js';
import { createAuthoredFreeEscapementMovement as earnshaw } from '../src/simulation/authored-free-escapements.js';
import { disposeMovementModel } from '../src/simulation/dispose-model.js';

const intervals = (line) => line.slice(1).map((p, i) => p.distanceTo(line[i]));

test('290 C and 291 A and i-k bend without hinging at their clamps', () => {
  for (const id of [290, 291]) {
    const model = plate({ id });
    const { root } = model;
    const { rocker } = root.userData.blocks;
    const leaves = id === 290 ? ['suspension-spring-C'] : ['detent-flexure-b-i', 'light-passing-spring-i-k'];
    for (const name of leaves) {
      const leaf = root.getObjectByName(name);
      // The light spring is held on the moving detent. The other roots
      // are fixed to the frame.
      const frame = name === 'light-passing-spring-i-k' ? rocker : root;
      let clamp, rest, flex = 0;
      for (let i = 0; i <= 400; i++) {
        model.update(i / 200);
        root.updateMatrixWorld(true);
        const transform = frame.matrixWorld.clone().invert().multiply(leaf.matrixWorld);
        const edges = leaf.geometry.userData.outline.outer.map(([x, y]) =>
          new THREE.Vector3(x, y, 0).applyMatrix4(transform));
        const line = edges.slice(0, edges.length / 2).map((p, j) => p.clone().lerp(edges.at(-1 - j), 0.5));
        clamp ??= [edges[0], edges.at(-1)];
        rest ??= intervals(line);
        assert.ok(clamp[0].distanceTo(edges[0]) < 1e-12 && clamp[1].distanceTo(edges.at(-1)) < 1e-12);
        intervals(line).forEach((length, j) => assert.ok(Math.abs(length - rest[j]) < 1e-12));
        const chord = new THREE.Line3(line[0], line.at(-1));
        const mid = line[(line.length - 1) / 2];
        flex = Math.max(flex, chord.closestPointToPoint(mid, true, new THREE.Vector3()).distanceTo(mid));
      }
      assert.ok(flex > 0.005, `${name} should curve between its ends`);
    }
    disposeMovementModel(model);
  }
});

test('313 ribbons preserve every interval, reach the block and pipe, and clear the moving jewel', () => {
  const model = earnshaw({ id: 313 });
  const { blocks: b, geometry: g, stateAtCyclePhase, displayTimeOffset } = model.root.userData;
  const leaves = [b.mainDetentSpring, b.passingSpring, b.detentBody];
  const rest = leaves.map((mesh) => intervals(mesh.userData.centerlinePoints));
  let worstStep = 0;
  for (const start of [0.237, 0.747]) {
    let previous;
    for (let i = 0; i <= 1000; i++) {
      const phase = start + i * 0.00002;
      const state = stateAtCyclePhase(phase);
      model.update(phase * g.balancePeriod - displayTimeOffset);
      const [main, passing, nose] = leaves.map((mesh, j) => {
        const line = mesh.userData.centerlinePoints;
        intervals(line).forEach((length, k) => assert.ok(Math.abs(length - rest[j][k]) < 1e-12));
        return line;
      });
      assert.ok(Math.abs(main[0].y - (b.fixedBlockD.position.y + 0.26)) < 1e-12);
      for (const p of [main.at(-1), passing[0], nose[0]]) {
        assert.ok(Math.hypot(p.x - b.lockingPipe.position.x, p.y - b.lockingPipe.position.y) < 0.08);
      }
      const jewel = state.unlockingJewelPoint;
      const clearance = phase < 0.5 ? 0.107 : 0.110;
      for (let j = 1; j < passing.length; j++) {
        const segment = new THREE.Line3(passing[j - 1], passing[j]);
        const center = new THREE.Vector3(jewel.x, jewel.y, passing[0].z);
        const near = segment.closestPointToPoint(center, true, new THREE.Vector3());
        assert.ok(near.distanceTo(center) >= clearance - 1e-9);
      }
      if (previous) passing.forEach((p, j) => { worstStep = Math.max(worstStep, p.distanceTo(previous[j])); });
      previous = passing;
    }
  }
  assert.ok(worstStep < 0.003, `no discontinuous reset at slip, max step ${worstStep}`);
  disposeMovementModel(model);
});

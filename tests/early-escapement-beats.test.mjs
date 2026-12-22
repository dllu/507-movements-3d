import assert from 'node:assert/strict';
import test from 'node:test';
import { createAuthoredPlateEscapementMovement as plate } from '../src/simulation/authored-plate-escapements.js';
import { polygonClipping } from '../src/simulation/finite-plate-geometry.js';
import { signedArea } from '../src/simulation/plate-escapement-kit.js';

// Project the rendered extrusions to their working plane, independently
// of the smaller collision polygons supplied to the wheel solver.
function outline(mesh) {
  const e = mesh.matrixWorld.elements;
  return mesh.geometry.userData.outline.outer.map(([x, y]) => [
    e[0] * x + e[4] * y + e[12], e[1] * x + e[5] * y + e[13],
  ]);
}

function overlap(a, b) {
  return polygonClipping.intersection([a], [b])
    .reduce((sum, [ring]) => sum + Math.abs(signedArea(ring)), 0);
}

function contactGap(point, ring) {
  let gap = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const [x, y] = ring[i], [u, v] = ring[(i + 1) % ring.length];
    const dx = u - x, dy = v - y;
    const px = point[0] - x, py = point[1] - y;
    const t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy)));
    gap = Math.min(gap, Math.hypot(px - t * dx, py - t * dy));
  }
  return gap;
}

function atStep(model, step) {
  const { solution: s, kinematics: k } = model.root.userData;
  model.update(s.startTime + step * s.dt - k.timeOrigin);
  model.root.updateMatrixWorld(true);
}

test('288 recoils on both pallets, 289 rests and receives two distinct impulses', () => {
  const recoil = plate({ id: 288 }).root.userData.solution;
  const model = plate({ id: 289 });
  const { solution: s, blocks } = model.root.userData;
  const wheel = blocks.wheelRotor.children[0], anchor = blocks.rocker.children[0];
  for (let side = 0; side < 2; side++) {
    const half = s.stepsPerPeriod / 2;
    let reverse = 0, rest = 0, impulse = 0;
    let active = side;
    for (let j = 1; j <= half; j++) {
      const i = side * half + j;
      reverse += Math.max(0, recoil.angles[i - 1] - recoil.angles[i]) / recoil.pitch;
      const advance = (s.angles[i] - s.angles[i - 1]) / s.pitch;
      assert.ok(advance >= 0, 'no reverse motion in 289');
      if (advance === 0) rest++;
      if (s.states[i] === 1) impulse += advance;
      if (s.states[i] === 0) active = 1 - side;
      if (s.states[i] === 0 || j % 8 !== 0) continue;
      atStep(model, i);
      const pallet = outline(anchor);
      const tips = outline(wheel).filter(([x, y]) => Math.hypot(x, y) > 2.7 && (active ? x > 0 : x < 0));
      const gap = Math.min(...tips.map(p => contactGap(p, pallet)));
      assert.ok(gap < 1e-5, 'contact on the correct pallet during rest and impulse, gap ' + gap);
    }
    assert.ok(reverse > 0.1, '288 pushes the escape wheel backwards on each swing');
    assert.ok(rest > 0.45 * half, '289 stands still during supplementary swing');
    assert.ok(impulse > 0.39 && impulse < 0.41, 'each impulse drives about 40% of a pitch');
    assert.ok(Math.abs(s.angles[(side + 1) * half] / s.pitch - (side + 1) / 2) < 1e-10);
  }
});

test('291 unlocks only on the driving swing and banks on d before the next tooth reaches the roller', () => {
  const model = plate({ id: 291 }), { root } = model;
  const { solution: s, blocks } = root.userData;
  const roller = root.getObjectByName('balance-impulse-roller-with-notch-g');
  const stop = root.getObjectByName('stop-d-under-detent');
  const stud = root.getObjectByName('discharging-stud-a');
  const spring = root.getObjectByName('light-passing-spring-i-k');
  let released = false, impulse = 0, silent = 0, drops = 0;
  for (let i = 1; i <= s.stepsPerPeriod; i++) {
    atStep(model, i);
    const advance = (s.angles[i] - s.angles[i - 1]) / s.pitch;
    if (spring.parent.rotation.z > 0) {
      assert.equal(blocks.rocker.rotation.z, 0);
      assert.ok(Math.abs(advance) < 1e-7, 'passing spring yields with wheel locked');
      silent++;
    }
    if (s.states[i] === 0 && s.states[i - 1] !== 0) {
      drops++;
      if (!released) assert.ok(blocks.rocker.rotation.z < 0, 'stop withdrawn');
      else assert.equal(blocks.rocker.rotation.z, 0, 'stop already back at end of impulse');
      released = true;
    }
    if (released) assert.ok(advance > -1e-7, 'no knock back after release');
    if (drops === 1 && s.states[i] === 1) impulse += advance;
    if (advance < 1e-5 && i % 4 !== 0) continue;
    for (const step of [i - 0.5, i]) {
      atStep(model, step);
      const wheel = outline(blocks.wheelRotor.children[0]);
      assert.ok(overlap(wheel, outline(stop)) < 1e-8);
      assert.ok(overlap(wheel, outline(roller)) < 1e-8);
      assert.ok(overlap(outline(stud), outline(spring)) < 1e-8);
    }
  }
  assert.equal(drops, 2, 'one drop into the notch and one onto the stop');
  assert.ok(impulse > 0.8 && impulse < 0.9);
  assert.ok(silent > 20);
});

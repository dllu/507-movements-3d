import { assertReadableTiming } from './helpers/display-timing.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { createMovementModel } from '../src/simulation/registry.js';

const catalog = JSON.parse(await readFile(new URL('../src/data/movements.json', import.meta.url), 'utf8'));
const movement = catalog.movements[238];
const model = createMovementModel(movement);
const d = model.root.userData, g = d.geometry, b = d.blocks;

test('239 has an involute spur gear and two independent pivoted stops', () => {
  assert.equal(movement.id, 239);
  assert.equal(d.archetype, movement.archetype);
  assert.equal(d.fidelity, 'authored');
  assert.equal(b.gear.userData.teeth, 18);
  assert.equal(b.gear.userData.toothProfile, 'involute');
  assert.equal(d.transmission.separatelyPivotedStopCount, 2);
  assert.equal(d.transmission.fullRotationPermittedWhileStopsSeated, false);
  assert.deepEqual(g.leftPivot.toArray(), [-3.152, 1.264]);
  assert.deepEqual(g.rightPivot.toArray(), [4.384, 1.76]);
  // Check points on an actual tooth against the involute at multiple radii.
  const base = g.gearPitchRadius * Math.cos(Math.PI / 9), positions = b.gearBody.geometry.attributes.position;
  const radii = new Set();
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), r = Math.hypot(x,y);
    const a = Math.atan2(y,x) - g.gearMountPhase;
    if (r <= base + 1e-5 || r >= g.gearOuterRadius - 1e-5 || Math.abs(a) >= g.toothPitch / 2) continue;
    const alpha = Math.acos(base/r);
    const half = g.toothPitch / 4 + Math.tan(Math.PI/9) - Math.PI/9 - (Math.tan(alpha) - alpha);
    assert.ok(Math.abs(Math.abs(a) - half) < 1e-6);
    radii.add(r.toFixed(4));
  }
  assert.ok(radii.size >= 16);
  for (const side of ['left', 'right']) {
    const stop = b[side + 'Stop'];
    assert.deepEqual(stop.children, [stop.userData.body, stop.userData.hub]);
    const plate = stop.userData.body.geometry.userData.plate;
    assert.equal(plate.low, -0.17); assert.equal(plate.high, 0.17);
    assert.equal(plate.polygons.length, 1, 'one piece');
    assert.equal(plate.polygons[0].length, 2, 'outline and pivot bore only');
  }
  model.root.traverse(o => assert.doesNotMatch(o.userData.role ?? '', /marker|index|support|journal/));
});

test('239 the arms stay stout up to the tapered heads', () => {
  for (const {upper, lower, sections, point} of Object.values(g.designs)) {
    for (const p of lower) for (let i = 1; i < upper.length; i++) {
      const a = upper[i-1], e = upper[i].clone().sub(a);
      const t = Math.min(1, Math.max(0, p.clone().sub(a).dot(e) / e.lengthSq()));
      assert.ok(a.clone().addScaledVector(e,t).distanceTo(p) > 0.4);
    }
    const widths = sections.map(([a,b]) => a.distanceTo(b));
    assert.ok(widths[0] < 0.02 && widths[1] > 0.34 && widths.at(-1) > 0.59);
    assert.ok(widths.every((width,i) => i === 0 || width > widths[i-1]));
    assert.ok(point.length() > g.gearRootRadius && point.length() < g.gearRootRadius + 0.1);
  }
});

test('239 starts running, catches under each stop, locks both and releases before reversing', () => {
  assert.equal(d.simulationBackend, 'baked-mujoco');
  assert.equal(d.sourceAnimation.available, false);
  assert.match(d.reconstructionNote, /involute/);
  assert.doesNotMatch(d.reconstructionNote, /test torque|small play|gravity.seated/i);
  for (const [t, sign, first, second] of [[0,-1,'right','left'], [3,1,'left','right']]) {
    const run = d.stateAtTime(t), entering = d.stateAtTime(t + 0.9);
    const locked = d.stateAtTime(t + 1.14), paired = d.stateAtTime(t + 1.75);
    assert.ok(run.wheelAngularSpeed * sign > 1 && entering.wheelAngularSpeed * sign > 1);
    assert.ok((entering.wheelAngle - run.wheelAngle) * sign > 3 * g.toothPitch);
    assert.ok(Math.abs(run.leftAngle) > 0.23 && Math.abs(run.rightAngle) > 0.23);
    assert.ok(Math.abs(entering[first + 'Angle']) < 0.12);
    assert.ok(Math.abs(entering[first + 'AngularSpeed']) > 0.6);
    assert.ok(Math.abs(locked[first + 'Angle']) < 0.002 && Math.abs(locked[second + 'Angle']) > 0.23);
    assert.ok(Math.abs(locked.wheelAngularSpeed) < 0.002);
    assert.ok(Math.abs(paired.wheelAngle - locked.wheelAngle) < 0.003);
    assert.ok(Math.abs(paired.leftAngle) < 0.001 && Math.abs(paired.rightAngle) < 0.001);
    assert.ok(Math.abs(paired.wheelAngularSpeed) < 0.0001);
  }
  assertReadableTiming(d.animationTiming);
});

test('239 playback follows the recorded positions and velocities, including at the loop seam', () => {
  for (const t of [0, 0.8, 1.14, 1.35, 2.2, 3.9, 4.14, 5.3, 6, 18, -6]) {
    model.update(t);
    const s = d.kinematics, h = 1e-7;
    const before = d.stateAtTime(t-h), after = d.stateAtTime(t+h);
    for (const [name, object] of [['wheel',b.gear.userData.rotor],['left',b.leftStop],['right',b.rightStop]]) {
      const angle = name + 'Angle';
      assert.equal(object.rotation.z, s[angle]);
      const v = (after[angle] - before[angle]) / (2*h);
      assert.ok(Math.abs(s[name + 'AngularSpeed'] - v) < 1e-5);
      assert.ok(Math.abs(d.stateAtTime(t + g.cyclePeriod)[angle] - s[angle]) < 1e-10);
    }
  }
});

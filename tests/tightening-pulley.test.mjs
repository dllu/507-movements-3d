import assert from 'node:assert/strict';
import test from 'node:test';
import loadMujoco from '@mujoco/mujoco';
import { makeTighteningPulleyPhysics } from '../src/simulation/mujoco-tightening-pulley/physics.js';
import { tighteningPulleyLayout, release, pickup, period, ropeRadius } from '../src/simulation/mujoco-tightening-pulley/layout.js';
import { makeTensionerMotion, createTighteningPulley } from '../src/simulation/mujoco-tightening-pulley/playback.js';

const layout = tighteningPulleyLayout();
const sample = makeTensionerMotion(layout);
const length = layout.curve.getLength();

test('005 both runs rebound while B is clear, and the loose rope can dip below the lower wheel', () => {
  const crossings = t => {
    const {curve, engagement} = sample(t);
    assert.equal(engagement, 0);
    const xs = [];
    for (const {v0: a, v3: b} of curve.curves) {
      if ((a.y < 0) !== (b.y < 0)) xs.push(a.x - a.y * (b.x - a.x) / (b.y - a.y));
    }
    assert.equal(xs.length, 2);
    return xs.sort((a, b) => a - b);
  };
  const [left, right] = crossings(4);
  const [backLeft, backRight] = crossings(5);
  const [nextLeft, nextRight] = crossings(6.75);
  assert.ok(backLeft - left > 0.4 && backLeft - nextLeft > 0.15);
  assert.ok(right - backRight > 0.06 && nextRight - backRight > 0.06);
  const low = Math.min(...sample(5.25).curve.curves.map(part => part.v0.y));
  assert.ok(low < layout.bottom.y - layout.drivenRadius - 0.08);
});

test('005 length, separation and tread clearances include interpolated frames and the visible strands', () => {
  const model = createTighteningPulley({id: 5});
  const {driver, driven, idler, belt} = model.root.userData.blocks;
  const wheels = [driver, driven, idler];
  const envelope = [Infinity, Infinity, Infinity], surface = [...envelope];
  let separation = Infinity;
  for (let tick = 0; tick <= period * 120; tick++) {
    const t = tick / 120;
    model.update(t);
    const {curve, mesh} = belt.userData;
    assert.ok(Math.abs(curve.getLength() - length) < 1e-9);
    const xyz = mesh.geometry.attributes.position.array;
    for (const [i, wheel] of wheels.entries()) {
      const {x, y} = wheel.position;
      const tread = wheel.userData.treadRadius;
      let r2 = Infinity;
      for (let j = 0; j < xyz.length; j += 3) {
        r2 = Math.min(r2, (xyz[j] - x) ** 2 + (xyz[j + 1] - y) ** 2);
      }
      surface[i] = Math.min(surface[i], Math.sqrt(r2) - tread);
    }
    const parts = curve.curves;
    for (let j = 0; j < parts.length; j++) {
      for (let k = 0; k < 12; k++) {
        const p = parts[j].getPoint(k / 12);
        for (let i = 0; i < wheels.length; i++) {
          const gap = p.distanceTo(wheels[i].position) - wheels[i].userData.treadRadius - ropeRadius;
          envelope[i] = Math.min(envelope[i], gap);
        }
      }
      for (let k = j + 2; k < Math.min(parts.length, j + parts.length - 1); k++) {
        separation = Math.min(separation, parts[j].v0.distanceTo(parts[k].v0));
      }
    }
  }
  assert.ok(separation > 2 * ropeRadius);
  assert.ok(envelope.every(gap => gap > 0), 'centreline minus rope radius: ' + envelope);
  assert.ok(surface.every(gap => gap > 0), 'rendered vertices: ' + surface);
});

test('005 seeking and loop handoffs preserve shape, turns and material travel', () => {
  const at = t => sample(t).curve.getPointAt(0.63);
  const point = at(4);
  const advance = sample(period).position;
  for (const t of [9.5, 2.5, 10, 0, 3.75, 8.3]) {
    const a = sample(t - 1e-6), b = sample(t + 1e-6);
    assert.ok(at(t - 1e-6).distanceTo(at(t + 1e-6)) < 1e-5);
    assert.ok(a.position.every((x, i) => Math.abs(x - b.position[i]) < 2e-5));
    const next = sample(t + period);
    assert.ok(sample(t).position.every((x, i) => Math.abs(x + advance[i] - next.position[i]) < 1e-9));
  }
  assert.ok(point.distanceTo(at(4)) < 1e-12);
  assert.ok(point.distanceTo(at(4 + period)) < 1e-12);
});

test('005 baked material points and both free bearings follow the live MuJoCo release and pickup', async () => {
  const sim = makeTighteningPulleyPhysics(await loadMujoco());
  try {
    const [startDriven, startIdler, startTravel] = sample(sim.state().time).position;
    let worst = 0, wheelError = 0;
    const steps = Math.round(0.05 / sim.timestep);
    for (let i = 0; i < 140; i++) {
      for (let j = 0; j < steps; j++) sim.step();
      const {time, points, driven, idler} = sim.state();
      if (time < release - 1e-8 || time > pickup + 1e-8) continue;
      const {curve, position: [output, roller, travel]} = sample(time);
      wheelError = Math.max(wheelError, Math.abs(output - startDriven - driven), Math.abs(roller - startIdler - idler));
      for (const [j, p] of points.entries()) {
        const u = (j / points.length + (travel - startTravel) / length) % 1;
        worst = Math.max(worst, p.distanceTo(curve.getPoint(u)));
      }
    }
    assert.ok(wheelError < 0.025, 'bearing angle error ' + wheelError);
    assert.ok(worst < 0.015, 'material point error ' + worst);
  } finally {
    sim.dispose();
  }
});

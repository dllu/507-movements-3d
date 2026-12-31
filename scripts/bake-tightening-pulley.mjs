import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import loadMujoco from '@mujoco/mujoco';
import * as THREE from 'three';
import { encodeSmoothArray } from '../src/simulation/baked/mujoco-bake-format.js';
import { makeTighteningPulleyPhysics, startTime } from '../src/simulation/mujoco-tightening-pulley/physics.js';
import { tighteningPulleyLayout, driverRadius, drivenRadius, idlerRadius, runningSpeed, release, pickup } from '../src/simulation/mujoco-tightening-pulley/layout.js';
import { smoothStep01 } from '../src/simulation/primitives.js';

const mujoco = await loadMujoco();
const start = 2.5, end = 9.5, fps = 40, knots = 112;
const rates = [-runningSpeed / drivenRadius, runningSpeed / idlerRadius, runningSpeed];

// Track the material coordinate passing the crown. Rephase the moving nodes
// before sampling so the fixed circular wraps stay still between frames.
function sample({time, points, driven, idler}, {curve, top, idlerAt}) {
  const length = curve.getLength();
  const crown = points.findIndex((p, i) => p.y > top.y && p.x <= 0 && points[(i + 1) % points.length].x > 0);
  assert.ok(crown >= 0);
  const a = points[crown], b = points[(crown + 1) % points.length];
  const fraction = (crown - a.x / (b.x - a.x)) / points.length;
  const exit = curve.getPoint(0).sub(top);
  const distance = length * (1 - fraction) - driverRadius * Math.atan2(exit.x, exit.y);
  const rope = new THREE.CatmullRomCurve3(points, true, 'catmullrom');
  const path = Array.from({length: knots}, (_, i) =>
    rope.getPoint(THREE.MathUtils.euclideanModulo(i / knots - distance / length, 1)));

  // A short contact on B can fall between nodes. Lift just that patch
  // out to the pitch circle before encoding the continuous centreline.
  const center = idlerAt(time);
  const spline = new THREE.CatmullRomCurve3(path, true, 'catmullrom');
  const nearest = Math.min(...spline.getPoints(8 * knots).map(p => p.distanceTo(center)));
  if (nearest < idlerRadius) {
    for (const p of path) {
      const radial = p.clone().sub(center);
      const weight = smoothStep01(1 - (radial.length() - idlerRadius) / 0.15);
      p.addScaledVector(radial.normalize(), weight * (idlerRadius - nearest));
    }
  }
  return [driven, idler, distance, ...path.flatMap(p => [p.x, p.y])];
}

function record(timestep) {
  const sim = makeTighteningPulleyPhysics(mujoco, {timestep});
  const rows = [];
  try {
    const stride = Math.round(1 / (fps * timestep));
    let worstGap = 0, worstLinkError = 0;
    const rest = sim.layout.curve.getLength() * (1 - 0.0008) / sim.model.ntendon;
    for (let tick = 0; tick <= (end - startTime) * fps * stride; tick++) {
      if (tick > 0) sim.step();
      if (tick % stride) continue;
      const state = sim.state();
      const {time, points} = state;
      const {top, bottom, idlerAt} = sim.layout, center = idlerAt(time);
      for (const [i, p] of points.entries()) {
        worstGap = Math.min(worstGap, p.distanceTo(top) - driverRadius, p.distanceTo(bottom) - drivenRadius,
          p.distanceTo(center) - idlerRadius);
        worstLinkError = Math.max(worstLinkError, Math.abs(p.distanceTo(points[(i + 1) % points.length]) / rest - 1));
      }
      if (time >= start - 1e-8) rows.push(sample(state, sim.layout));
    }
    console.log({timestep, frames: rows.length, worstGap, worstLinkError});
    assert.equal(rows.length, 1 + (end - start) * fps);
    assert.ok(worstGap > -0.002 && worstLinkError < 0.005);
    return rows;
  } finally {
    sim.dispose();
  }
}

const rows = record(0.0005);
const fine = record(0.00025);
const error = rows.map((row, i) => row.map((value, j) => Math.abs(value - fine[i][j])));
const maxPosition = Math.max(...error.map(row => Math.max(...row.slice(3))));
const maxOutput = Math.max(...error.map(row => row[0]));
const maxIdler = Math.max(...error.map(row => row[1]));
console.log({maxPosition, maxOutput, maxIdler});
assert.ok(maxPosition < 0.003 && maxOutput < 0.003 && maxIdler < 0.02);

// Record departures from uniform rotation/travel. Match the steady taut
// solution on either side of the dynamic interval, preserving net turns.
const {curve} = tighteningPulleyLayout();
const steady = Array.from({length: knots}, (_, i) => curve.getPoint(i / knots)).flatMap(p => [p.x, p.y]);
const values = rows.flatMap((row, i) => {
  const t = start + i / fps;
  const blend = smoothStep01(Math.min((t - start) / (release - start), (end - t) / (end - pickup)));
  return row.map((value, j) => {
    if (j >= 3) return THREE.MathUtils.lerp(steady[j - 3], value, blend);
    const drift = value - rows[0][j] - rates[j] * (t - start);
    const final = rows.at(-1)[j] - rows[0][j] - rates[j] * (end - start);
    return THREE.MathUtils.lerp(t < release ? 0 : final, drift, blend);
  });
});
const track = encodeSmoothArray(values, 3 + knots * 2, 0.00005);
assert.equal(track.type, 'd2');
await writeFile(new URL('../src/simulation/mujoco-tightening-pulley/motion.js', import.meta.url),
  '// Generated by scripts/bake-tightening-pulley.mjs\nexport default ' + JSON.stringify({start, fps, track}) + ';\n');

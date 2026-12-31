// Track the actual pawl plate over a crown tooth. The round nose witness
// remains a separate clearance check. Only the drop after release is timed.
import * as THREE from 'three';
import { readFile, writeFile } from 'node:fs/promises';
import { createAuthoredIntermittentMovement as create } from '../src/simulation/authored-intermittent.js';
import { solidSurface, surfacePoints } from '../tests/helpers/solid-surface.mjs';

const model = create({id: 237}), {blocks, geometry: g} = model.root.userData;
const teeth = blocks.crownWheel.userData.crownTeeth;
const fields = teeth.map(t => solidSurface(t.geometry));
const nose = blocks.pawlNose.position;
const points = surfacePoints(blocks.pawlBody.geometry);
const clearance = 0.0002;
const point = new THREE.Vector3();

// The hinge frame has radial x, tangential y and vertical z. Lift is
// negative rotation around x. Only the two adjacent teeth can be nearer.
function gapAt(p, angle, lift, limit = Infinity) {
  const c = Math.cos(lift), s = Math.sin(lift);
  const x = g.armPawlPivotRadius + p.x, y = p.y * c + p.z * s;
  const z = g.armPivotHeight - p.y * s + p.z * c;
  const radius = p === nose ? g.pawlNoseRadius : 0;
  if (z > g.wheelTipHeight + limit + radius) return Infinity;
  point.set(x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle), z);
  const sector = Math.floor((Math.atan2(point.y, point.x) - g.crownMountPhase) / g.toothPitch);
  let gap = Infinity;
  for (let i = sector - 1; i <= sector + 1; i++) {
    const field = fields[THREE.MathUtils.euclideanModulo(i, fields.length)];
    if (field.box.distanceToPoint(point) > Math.max(0, limit + radius)) continue;
    gap = Math.min(gap, field.signedDistance(point) - radius);
  }
  return gap;
}

// The limiting vertex usually stays the same from one sample to the next.
// Refine its angle first, then check the entire plate, including the edges
// and triangle midpoints. Repeat whenever another point needs more lift.
let active = nose;
function restingLift(angle, floor) {
  let lift = floor;
  for (let pass = 0; pass < 32; pass++) {
    if (gapAt(active, angle, lift) < clearance) {
      let low = lift;
      do {
        low = lift;
        lift += 0.001;
        if (lift > 0.8) throw new Error(`No clear lift at ${angle}`);
      } while (gapAt(active, angle, lift) < clearance);
      for (let i = 0; i < 28; i++) {
        const mid = (low + lift) / 2;
        if (gapAt(active, angle, mid) >= clearance) lift = mid;
        else low = mid;
      }
    }
    let best = Math.min(clearance, gapAt(nose, angle, lift));
    active = nose;
    for (const p of points) {
      const gap = gapAt(p, angle, lift, best);
      if (gap < best) { best = gap; active = p; }
    }
    if (best >= clearance - 1e-12) return lift;
  }
  throw new Error(`Lift did not converge at ${angle}`);
}

const returnAngle = travel => g.lowArmAngle + travel + g.toothPitch;
const perPitch = 1280;
const count = Math.round(perPitch * g.armSwing / g.toothPitch);
const step = g.armSwing / count, samples = [0];
if (Math.abs(perPitch * step - g.toothPitch) > 1e-12) throw new Error('Use a whole number of samples per pitch');
for (let i = 1; i <= count; i++) {
  // Follow the crest until the plate can drop. The floor prevents the
  // search jumping through the tooth to the empty space below its edge.
  samples.push(restingLift(returnAngle(i * step), Math.max(0, samples[i - 1] - 0.015)));
}
// The sharp crest can enter the gap between two sampled points on the
// round toe. Intersect the rising corner with the entire toe circle in
// radial slices, including both cheeks. Take the upper hinge solution.
const face = g.baseTipAngleOffset - g.faceContactOffset;
const toeRadius = g.pawlNoseRadius / Math.cos(face);
function clearCrest(travel) {
  let required = 0;
  for (let i = 0; i <= 16; i++) {
    const x = g.armPawlPivotRadius + g.pawlWidth * (i / 16 - 0.5);
    const scale = x / g.armPawlPivotRadius;
    const y = g.pawlTipTangent * scale, z = g.pawlTipVertical;
    const edgeY = x * Math.tan(face + g.toothPitch - travel);
    const edgeZ = g.wheelTipHeight - g.armPivotHeight;
    const a = Math.hypot(y, z), b = Math.hypot(edgeY, edgeZ);
    const r = toeRadius * Math.max(1, scale) + clearance;
    if (Math.abs(a - b) >= r) continue;
    const offset = Math.acos((a*a + b*b - r*r) / (2*a*b));
    required = Math.max(required, Math.atan2(z, y) - Math.atan2(edgeZ, edgeY) + offset);
  }
  return required;
}
let peak = 0;
for (let i = 1; i <= count; i++) {
  samples[i] = Math.max(samples[i], clearCrest(i * step));
  if (samples[i] > samples[peak]) peak = i;
}
const peakLift = samples[peak], peakTravel = peak * step;
const startTravel = samples.findIndex(x => x > 0) * step;
// Blend into the next ramp after the last corner clears. Keep the
// solved envelope as the lower bound throughout the prescribed drop.
const release = peak + Math.round(0.020 * count);
const land = peak + Math.round(0.205 * count);
if (land >= count) throw new Error('Insufficient travel after the crest');
for (let i = peak + 1; i < land; i++) {
  const u = Math.max(0, (i - release) / (land - release));
  // Blend into the moving contact height one pitch behind so the
  // incoming toe has the slope of the new ramp when it lands.
  const drop = peakLift + (samples[i - perPitch] - peakLift) * u * u * (3 - 2 * u);
  samples[i] = Math.max(samples[i], drop);
}
// The approach retraces the lower ramp with the wheel stationary.
const landLift = samples[count - perPitch];
samples[count] = landLift;

// Keep a short list of the actual contact points in the rigid pawl frame.
// At playback the nearest triangle and normal follow that moving point.
const witnesses = [];
let crest = peak;
for (let i = 1; i <= count; i++) {
  if (!samples[i] || (i > peak && i < land)) continue;
  const angle = returnAngle(i * step);
  let best = Infinity, witness;
  for (const p of points) {
    const gap = gapAt(p, angle, samples[i], best);
    if (gap < best) { best = gap; witness = p; }
  }
  if (best < -1e-7) throw new Error(`Overlap at ${i}: ${best}`);
  if (i <= peak && best > clearance + 1e-6) crest = Math.min(crest, i);
  if (i >= crest && i < land) continue;
  if (!witnesses.length || !witness.equals(witnesses.at(-1).point)) witnesses.push({start:i, point:witness});
}
const data = {samples, witnesses: witnesses.map(({start, point}) => [start, ...point.toArray()]),
  peak, armSwing:g.armSwing, peakLift, peakTravel, startTravel, crestTravel:crest * step, landTravel:land * step,
  overtravel:g.overtravel, landLift};
const output = '// Generated by scripts/generate-crown-pawl-237-return.mjs.\nexport const crown237Return = '+JSON.stringify(data)+';\n';
const target = new URL('../src/simulation/baked/crown-pawl-237-return.js', import.meta.url);
if (process.argv.includes('--check')) {
  if (await readFile(target, 'utf8') !== output) throw new Error('237 bake differs; regenerate');
  console.log('237 return bake is byte-identical');
} else {
  await writeFile(target, output);
  console.log({samples:samples.length, peakLift, peakTravel, startTravel, landLift, witnesses:witnesses.length});
}

// Movement 303. Fit the plate to the dead and impulse faces in the frame of
// arbor C. The swept teeth bound the design, but do not cut their individual
// facets, nicks or sample noise into the finished pallets.
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import * as THREE from 'three';
import { grahamToothOutline } from '../src/simulation/authored-deadbeat-escapements.js';
import { createMovementModel } from '../src/simulation/registry.js';
import { polygon, polygonGap } from './lib/snap-counter-planar-study.mjs';

const SAMPLES = 4000;
const WHEEL_BEVEL = 0.003;
const ANCHOR_BEVEL = 0.003;
const RUNNING_CLEARANCE = 0.003;
// Three's ExtrudeGeometry caps the length of a bevel mitre at sqrt(2).
const CLEARANCE = Math.SQRT2 * (WHEEL_BEVEL + ANCHOR_BEVEL) + RUNNING_CLEARANCE;
const HUB_RADIUS = 0.45;
const HALF_ARM = 0.18;
const ELBOW = 0.09;
const FACE_OFFSET = 0.018;
const PALLET_THICKNESS = 0.465;

const catalog = JSON.parse(await readFile(new URL('../src/data/movements.json', import.meta.url), 'utf8'));
const data = createMovementModel(catalog.movements[302]).root.userData;
const g = data.geometry;
const pivot = new THREE.Vector2(g.anchorPivot.x, g.anchorPivot.y);
const origin = new THREE.Vector2();
const polar = (r, theta) => new THREE.Vector2(r * Math.cos(theta), r * Math.sin(theta));
const direction = (p) => Math.atan2(p.y, p.x);
function arc(center, radius, a, b) {
  const count = Math.ceil(Math.abs(b - a) * 48);
  return Array.from({ length: count + 1 }, (_, k) => polar(radius, a + (b - a) * k / count).add(center));
}

// Near intersection of a line with a circle about C.
function meet(point, tangent, radius) {
  const base = point.clone().addScaledVector(tangent, -point.dot(tangent));
  return base.addScaledVector(tangent, Math.sign(point.dot(tangent)) * Math.sqrt(radius ** 2 - base.lengthSq()));
}

function side({ side: s, lockPoints, impulsePoints }, armDegrees, reliefDegrees) {
  // D bears on the outer arc. E bears on the inner one, which needs a
  // little extra clearance for the tooth flank at maximum lock.
  const lock = lockPoints[0].length() - s * (s > 0 ? FACE_OFFSET : 0.030);
  const back = lock - s * PALLET_THICKNESS;
  // The middle 60% of the prescribed impulse gives the slope of a single
  // flat. The eased ends turn away at release and must not curl the flat.
  const at = (t) => impulsePoints[Math.round(t * (impulsePoints.length - 1))];
  const tangent = at(0.8).clone().sub(at(0.2)).normalize();
  const foot = at(0.5).clone().addScaledVector(new THREE.Vector2(-tangent.y, tangent.x), FACE_OFFSET);
  const entry = meet(foot, tangent, lock);
  const tip = foot.clone().addScaledVector(tangent, at(1).clone().sub(foot).dot(tangent));
  const heel = meet(tip, tangent.clone().rotateAround(origin, THREE.MathUtils.degToRad(reliefDegrees)), back);

  // Parallel arm edges meet the concentric pallet. The outside bend is
  // tangent to both the straight arm and the outer circle.
  const inner = Math.min(lock, back), outer = Math.max(lock, back);
  const a = THREE.MathUtils.degToRad(armDegrees);
  const inset = a - s * Math.asin((HALF_ARM - ELBOW) / (outer - ELBOW));
  const start = a - s * Math.asin(HALF_ARM / HUB_RADIUS);
  const end = a + s * Math.asin(HALF_ARM / HUB_RADIUS);
  const elbow = arc(polar(outer - ELBOW, inset), ELBOW, a - s * Math.PI / 2, inset);
  const rim = arc(origin, outer, inset, direction(s > 0 ? entry : heel));
  const throat = arc(origin, inner, direction(s > 0 ? heel : entry), a + s * Math.asin(HALF_ARM / inner));
  return { start, end, points: [...elbow, ...rim.slice(1), tip, ...throat] };
}

// Brown's arms are about 36 degrees below horizontal. The two relief angles
// let the neighbouring tooth pass the heel at opposite ends of the swing.
const left = side(data.palletProfiles.left, -146, 42);
const right = side(data.palletProfiles.right, -37, 48);
const outer = [
  ...left.points,
  ...arc(origin, HUB_RADIUS, left.end, right.end),
  ...right.points.slice().reverse(),
  ...arc(origin, HUB_RADIUS, right.start, left.start + 2 * Math.PI),
].map((p) => p.toArray().map((v) => Number(v.toFixed(7))));

// Check the entire wheel (including root lands) against the rounded plate.
// The wheel advances monotonically and samples include the two anchor
// extrema. Between samples, bound any vertex's travel by the sum of its
// arcs about the wheel centre and about C in the moving frame.
const plate = polygon(outer);
const tooth = grahamToothOutline(g);
const wheel = Array.from({ length: g.toothCount }, (_, k) =>
  tooth.map((p) => p.clone().rotateAround(origin, k * g.toothPitch))).flat();
let previous = data.stateAtTime(0), minimum = Infinity;
for (let i = 0; i <= SAMPLES; i++) {
  const state = data.stateAtTime(g.pendulumPeriod * i / SAMPLES);
  const transformed = wheel.map((p) => p.clone().rotateAround(origin, state.wheelAngle)
    .sub(pivot).rotateAround(origin, -state.anchorAngle).toArray());
  const travel = g.toothTipRadius * Math.abs(state.wheelAngle - previous.wheelAngle)
    + (pivot.length() + g.toothTipRadius) * Math.abs(state.anchorAngle - previous.anchorAngle);
  const gap = polygonGap(plate, polygon(transformed)) - travel;
  if (!(gap > CLEARANCE)) throw new Error(`303 tooth clearance at sample ${i}: ${gap} <= ${CLEARANCE}`);
  minimum = Math.min(minimum, gap);
  previous = state;
}

const fingerprint = Object.fromEntries(['anchorAmplitude', 'impulseAdvance', 'leftLockReferenceAngle', 'lockingAmplitudeFraction',
  'pendulumPeriod', 'releaseAmplitudeFraction', 'rightLockReferenceAngle', 'toothCount', 'toothLeanAngle', 'toothTipRadius',
  'wheelRootRadius'].map((key) => [key, g[key]]).concat([['anchorPivot', [pivot.x, pivot.y]]]));
const inputs = JSON.stringify({ SAMPLES, CLEARANCE, fingerprint, outer });
const hash = createHash('sha256').update(inputs).digest('hex').slice(0, 16);
const file = `// Generated by scripts/generate-graham-303-anchor.mjs; do not edit.
export const GRAHAM_303_ANCHOR = Object.freeze(${JSON.stringify({
  inputHash: hash, geometryFingerprint: fingerprint, samples: SAMPLES, clearance: CLEARANCE, wheelBevel: WHEEL_BEVEL,
  anchorBevel: ANCHOR_BEVEL, runningClearance: RUNNING_CLEARANCE, outer,
})});
`;
await writeFile(new URL('../src/simulation/baked/graham-303-anchor.js', import.meta.url), file);
console.log(JSON.stringify({ hash, vertices: outer.length, minimum, clearance: CLEARANCE }));

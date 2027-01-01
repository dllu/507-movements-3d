// Movement 303. Fit the plate to the dead and impulse faces in the frame of
// arbor C. The swept teeth bound the design, but do not cut their individual
// facets, nicks or sample noise into the finished pallets.
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import * as THREE from 'three';
import { grahamToothOutline } from '../src/simulation/authored-deadbeat-escapements.js';
import { createMovementModel } from '../src/simulation/registry.js';
import { polygon, polygonGap } from './lib/snap-counter-planar-study.mjs';

const SAMPLES = 12000;
const WHEEL_BEVEL = 0;
const ANCHOR_BEVEL = 0;
const RUNNING_CLEARANCE = 0.0002;
const CLEARANCE = RUNNING_CLEARANCE;
const HALF_ARM = 0.18;
const ELBOW = 0.09;
const FACE_OFFSET = 0.0016;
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
  // The lock is concentric about C and the two end points of the
  // stroke determine the impulse flat. Leave the same fine running
  // allowance on both, without expanding the solids with a bevel.
  const lock = lockPoints[0].length() - s * FACE_OFFSET;
  const back = lock - s * PALLET_THICKNESS;
  const tangent = impulsePoints.at(-1).clone().sub(impulsePoints[0]).normalize();
  const foot = impulsePoints[0].clone().addScaledVector(new THREE.Vector2(-tangent.y, tangent.x), FACE_OFFSET);
  const entry = meet(foot, tangent, lock);
  const tip = foot.clone().addScaledVector(tangent, impulsePoints.at(-1).clone().sub(foot).dot(tangent));
  const heel = meet(tip, tangent.clone().rotateAround(origin, THREE.MathUtils.degToRad(reliefDegrees)), back);

  // Parallel arm edges meet the concentric pallet. The outside bend is
  // tangent to both the straight arm and the outer circle.
  const inner = Math.min(lock, back), outer = Math.max(lock, back);
  const a = THREE.MathUtils.degToRad(armDegrees);
  const inset = a - s * Math.asin((HALF_ARM - ELBOW) / (outer - ELBOW));
  // Brown's broad crown is part of the arms. Join each shoulder to
  // the horizontal crown and throat with matching tangent directions.
  const shoulder = (outside) => {
    const side = outside ? -s : s;
    const point = polar(outside ? .80 : .61, a).add(polar(HALF_ARM, a + side * Math.PI / 2));
    const height = outside ? .36 : -.34;
    return new THREE.CubicBezierCurve(
      point, point.clone().sub(polar(outside ? .45 : .18, a)),
      new THREE.Vector2(-s * (outside ? .46 : .13), height),
      new THREE.Vector2(0, height),
    ).getPoints(96);
  };
  const elbow = arc(polar(outer - ELBOW, inset), ELBOW, a - s * Math.PI / 2, inset);
  const rim = arc(origin, outer, inset, direction(s > 0 ? entry : heel));
  const throat = arc(origin, inner, direction(s > 0 ? heel : entry), a + s * Math.asin(HALF_ARM / inner));
  return { top: shoulder(true), bottom: shoulder(false), points: [...elbow, ...rim.slice(1), tip, ...throat] };
}

// Brown's arms are about 36 degrees below horizontal. The two relief angles
// let the neighbouring tooth pass the heel at opposite ends of the swing.
const left = side(data.palletProfiles.left, -146, 81);
const right = side(data.palletProfiles.right, -37, 83);
const outer = [
  ...left.points,
  ...left.bottom, ...right.bottom.slice(0, -1).reverse(),
  ...right.points.slice().reverse(),
  ...right.top, ...left.top.slice(0, -1).reverse(),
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

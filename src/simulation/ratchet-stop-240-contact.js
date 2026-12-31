import * as THREE from 'three';
import { tangentArcs } from './tangent-profile.js';

// Work in engraving pixels until the plate outlines have been drawn. The
// root-to-tip edge leans *behind* the radius. The long edge runs all the way
// to the next root. The tiny land keeps the sharp point a finite face.
export const scale240 = .014;
export const wheel240 = {
  teeth: 20, mountPhase: THREE.MathUtils.degToRad(135),
  rootRadius: 120 * scale240, outerRadius: 134.6 * scale240,
  toothOuterStartPhase: -1.65 / 18, toothOuterEndPhase: -1.25 / 18,
  boreRadius: 0.41, boreSegments: 128, depth: 0.28,
};
export const pixel240 = (x, y) => new THREE.Vector2((x - 214) * scale240, (234 - y) * scale240);
const cam = [224,391,14];
export const cam240 = { center: pixel240(cam[0],cam[1]), radius: cam[2] * scale240 };
export const springAnchor240 = pixel240(255, 455);
const toePixels = 1.6;
const V = (x, y) => new THREE.Vector2(x, y);
const circleAt = (p, r) => [p.x, p.y, r];
const arc = (a, b, c) => tangentArcs([a,b,c], 128)[1].map(p => V(...p));
const bezier = (a, b, c, d) => new THREE.CubicBezierCurve(a,b,c,d).getPoints(32);
const toe = p => circleAt(p, toePixels);

// Short straight lands leave the round toe along the undercut face.
function hookOutline(p, t, n) {
  const eye = [54,241,12], top = [133,104,4];
  const hollow = circleAt(p.clone().addScaledVector(t,19).addScaledVector(n,-5.1), -3.5);
  const end = arc(top, toe(p), hollow);
  const inside = arc(toe(p), hollow, [78,177,0]);
  const heel = arc([70,192,0], eye, [59,171,0]);
  const tip = arc([100,123,0], top, toe(p));
  return [...tip, ...end, ...inside,
    ...bezier(inside.at(-1), V(89,152), V(70,199), heel[0]).slice(1),
    ...heel.slice(1), ...bezier(heel.at(-1), V(53,187), V(89,129), tip[0]).slice(1,-1)];
}

function straightOutline(p, t, n) {
  const eye = [476,144,15];
  const top = circleAt(p.clone().addScaledVector(t,19).addScaledVector(n,1.4), 3);
  const start = arc(toe(p),top,[373,106,0]);
  const heel = arc([411,121,0],eye,[413,151,0]);
  const end = arc([323,125,0],toe(p),top);
  return [...start, ...bezier(start.at(-1), V(367,106), V(421,123), heel[0]).slice(1),
    ...heel.slice(1), ...bezier(heel.at(-1), V(423,152), V(365,127), end[0]).slice(1),
    ...end.slice(1)];
}

function catchOutline(p, t, n) {
  const corner = circleAt(p.clone().addScaledVector(t,18).addScaledVector(n,-6.6), -5);
  const end = arc([223,369,0], toe(p), corner);
  const fillet = arc(toe(p), corner, cam);
  const bearing = arc(corner, cam, [202,405,0]);
  // A flat seat across the top of the leaf blends into the eccentric
  // radius at the right. The long tail curls down into a rounded grip.
  const tail = [V(202,405)];
  const curve = (a,b,c) => tail.push(...bezier(tail.at(-1),a,b,c).slice(1));
  curve(V(189,405), V(184,399), V(171,399));
  curve(V(151,399), V(166,426), V(148,426));
  curve(V(139,426), V(134,420), V(134,410));
  curve(V(134,381), V(165,392), V(193,381));
  curve(V(215,375), V(223,369), end[0]);
  return [...end, ...fillet, ...bearing, ...tail.slice(0,-1)];
}

export function stops240(profile) {
  return [
    ['hook-gravity-stop', 'hook', [54,241], 0, 1, hookOutline],
    ['straight-gravity-stop', 'straight', [476,144], 16, -1, straightOutline],
    ['spring-pawl-stop', 'spring', [214,386], 8, -1, catchOutline],
  ].map(([key, style, joint, rootIndex, liftSign, draw], index) => {
    const root = profile[rootIndex * 3], outer = profile[rootIndex * 3 + 1];
    const tangent = outer.clone().sub(root).normalize();
    const normal = V(tangent.y, -tangent.x);
    // Fit the same round tip to the ramp and retaining face with the
    // contact allowance used by the two collision surfaces.
    const prev = profile[(rootIndex * 3 + profile.length - 1) % profile.length];
    const ramp = root.clone().sub(prev).normalize(), other = V(ramp.y,-ramp.x);
    const offset = toePixels * scale240 + .0008;
    const seat = root.clone().addScaledVector(tangent, offset * (1 - normal.dot(other)) / tangent.dot(other));
    const center = seat.clone().addScaledVector(normal, offset);
    const pivot = pixel240(...joint), arm = center.clone().sub(pivot);
    const outline = draw(V(214 + center.x / scale240, 234 - center.y / scale240),
      V(tangent.x,-tangent.y), V(normal.x,-normal.y)).map(p => pixel240(p.x,p.y).sub(pivot));
    return {key, style, index, pivot, joint, liftSign, rootIndex, seat, center, arm, outline};
  });
}

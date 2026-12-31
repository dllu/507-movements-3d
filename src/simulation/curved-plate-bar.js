import * as THREE from 'three';
import { circle, plate, poly, polygonClipping as clip } from './finite-plate-geometry.js';

// A cubic per span. Keep the joint centres as exact interpolation points
// while allowing the tangent to change across a round boss.
export function plateBarPath(start, ...spans) {
  const path = new THREE.CurvePath();
  const point = ([x, y]) => new THREE.Vector3(x, y, 0);
  let from = point(start);
  for (const [control1, control2, end] of spans) {
    const to = point(end);
    path.add(new THREE.CubicBezierCurve3(from, point(control1), point(control2), to));
    from = to;
  }
  return path;
}

// Offset normal to the centreline so even steep portions keep their gauge.
// Join bosses and cut bores on the returned polygon before extruding it.
export function curvedBarOutline(curve, halfWidth, count = 128) {
  const left = [], right = [];
  for (let i = 0; i <= count; i++) {
    const u = i / count;
    const p = curve.getPointAt(u), t = curve.getTangentAt(u);
    const w = halfWidth(p, u);
    left.push([p.x - t.y * w, p.y + t.x * w]);
    right.push([p.x + t.y * w, p.y - t.x * w]);
  }
  return poly([...left, ...right.reverse()]);
}

// 448, 450 and 451 show ink around two pin holes. Only the outline and
// occasional shading appear at the grip, which we read as a solid knob.
export function pumpHandle(curve, halfDepth, eyes) {
  const tip = curve.getPoint(1);
  const band = curvedBarOutline(curve, (_, u) => .106 - .035 * u);
  const profile = clip.union(band, poly(circle([tip.x, tip.y], .19, 64)),
    ...eyes.map(({ x, radius }) => poly(circle([x, 0], radius, 64))));
  const bored = clip.difference(profile,
    ...eyes.map(({ x, bore }) => poly(circle([x, 0], bore, 64))));
  return plate(bored, -halfDepth, halfDepth);
}

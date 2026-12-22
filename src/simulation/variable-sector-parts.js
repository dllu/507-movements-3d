import * as THREE from 'three';
import { smoothExtrudeGeometry } from './smooth-extrusion.js';

const TURN = 2 * Math.PI;

// Walk a single outline, from one radial edge along the teeth and back
// around the exposed part of the hub. The two driver end teeth stop at
// their centre lines. No web, root or tooth extends into the next sector.
function blankOutline({
  baseRadius, hubRadius, involuteStartRadius, pitchHalfToothAngle,
  pressureAngle, rootRadius, sectorEnd, sectorStart, teeth,
}) {
  const points = [];
  const point = (radius, angle) => {
    points.push(new THREE.Vector2(radius * Math.cos(angle), radius * Math.sin(angle)));
  };
  const arcTo = (radius, start, end) => {
    const count = Math.ceil((end - start) / (TURN / 256));
    for (let i = 1; i <= count; i++) point(radius, start + (end - start) * i / count);
  };
  const parameter = radius => Math.sqrt(Math.max(0, (radius / baseRadius) ** 2 - 1));
  const atBase = pitchHalfToothAngle + Math.tan(pressureAngle) - pressureAngle;
  const halfWidth = t => atBase - (t - Math.atan(t));
  const t0 = parameter(involuteStartRadius);
  const rootHalfWidth = halfWidth(t0);
  let rootStart = sectorStart;
  for (const { centerAngle, outerRadius, index, transitionRelieved } of teeth) {
    const firstStub = transitionRelieved && index === 0;
    const lastStub = transitionRelieved && index === teeth.length - 1;
    const t1 = parameter(outerRadius);
    const tipStart = firstStub ? sectorStart : centerAngle - halfWidth(t1);
    const tipEnd = lastStub ? sectorEnd : centerAngle + halfWidth(t1);
    const flankPoint = (i, side) => {
      const t = t0 + (t1 - t0) * i / 24;
      point(baseRadius * Math.sqrt(1 + t * t), centerAngle + side * halfWidth(t));
    };
    if (firstStub) {
      point(outerRadius, sectorStart);
    } else {
      if (index === 0) point(rootRadius, sectorStart);
      arcTo(rootRadius, rootStart, centerAngle - rootHalfWidth);
      if (rootRadius < involuteStartRadius) point(involuteStartRadius, centerAngle - rootHalfWidth);
      for (let i = 1; i <= 24; i++) flankPoint(i, -1);
    }
    arcTo(outerRadius, tipStart, tipEnd);
    if (!lastStub) {
      for (let i = 23; i >= 0; i--) flankPoint(i, 1);
      rootStart = centerAngle + rootHalfWidth;
      if (rootRadius < involuteStartRadius) point(rootRadius, rootStart);
    }
  }
  if (!teeth.at(-1).transitionRelieved) arcTo(rootRadius, rootStart, sectorEnd);
  point(hubRadius, sectorEnd);
  arcTo(hubRadius, sectorEnd, sectorStart + TURN);
  return points;
}

// The offline cutter needs the original, uncut output blank. Build it on
// request, without carrying an extra set of invisible meshes in the scene.
export function sectorGeometry(spec, relief) {
  const points = relief ? relief.map(p => new THREE.Vector2(...p)) : blankOutline(spec);
  const shape = new THREE.Shape(points);
  // Turn the bore samples half a step so earcut's bridge to the outer
  // contour cannot be collinear with a sector's horizontal radial edge.
  const bore = Array.from({ length: 128 }, (_, i) => {
    const angle = TURN * (i + 0.5) / 128;
    return new THREE.Vector2(Math.cos(angle), Math.sin(angle)).multiplyScalar(spec.boreRadius);
  });
  shape.holes.push(new THREE.Path(bore));
  return smoothExtrudeGeometry(shape, spec.depth, { low: -spec.depth / 2 });
}

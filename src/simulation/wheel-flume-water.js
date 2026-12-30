import * as THREE from 'three';
import {poly, polygonClipping} from './finite-plate-geometry.js';

// The last section of a falling sheet lies in its receiving surface. Shear
// the section in the flow direction, preserving its projected thickness.
// The flume and pool are static in the same X,Z frame. Build this once.
export function flattenFlumeLanding(stream, height) {
  const {points} = stream.path, n = points.length;
  const {position} = stream.geometry.attributes;
  const hit = [];
  for (let i = n - 10; i < n; i++) {
    const direction = points[i].clone().sub(points[i - 1]);
    const shear = THREE.MathUtils.smoothstep(i, n - 10, n - 1);
    for (let j = 0; j < stream.ringSize; j++) {
      const k = i * stream.ringSize + j;
      const p = new THREE.Vector3().fromBufferAttribute(position, k);
      const offset = height - points.at(-1).y + points[i].y - p.y;
      p.addScaledVector(direction, shear * offset / direction.y);
      position.setXYZ(k, p.x, p.y, p.z);
      if (i === n - 1 && j % 2 === 0) hit.push([position.getX(k), position.getZ(k)]);
    }
  }
  stream.geometry.computeVertexNormals();
  stream.geometry.computeBoundingBox();
  stream.geometry.computeBoundingSphere();

  return hit;
}

export function joinFlumeToPool(stream, pool, level, {cutaway = false, openBase} = {}) {
  const hit = flattenFlumeLanding(stream, pool.position.y + level).map(([x, z]) => [x, -z]);
  // Replace the pool lid with a flat face pierced by that exact rectangle.
  // On the axial turbine it cuts a notch out of the front section too.
  const {index, attributes: {position: p, normal}} = pool.geometry;
  const xyz = [], normals = [], rim = new Map();
  const vertex = k => index ? index.getX(k) : k;
  const at = (k, y) => Math.abs(p.getY(k) - y) < 1e-6;
  for (let i = 0; i < (index?.count ?? p.count); i += 3) {
    const corners = [vertex(i), vertex(i + 1), vertex(i + 2)];
    if (corners.every(k => at(k, level))) continue;
    if (openBase !== undefined && corners.every(k => at(k, openBase))) continue;
    for (const k of corners) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
      xyz.push(x, y, z);
      normals.push(normal.getX(k), normal.getY(k), normal.getZ(k));
      if (at(k, level)) {
        const v = [x, cutaway && Math.abs(z) < 1e-6 ? 0 : -z];
        rim.set(v.map(q => q.toFixed(6)).join(), v);
      }
    }
  }
  const angle = ([x, z]) => Math.atan2(z, x);
  const byAngle = (a, b) => angle(a) - angle(b);
  const outer = [], inner = [];
  for (const point of rim.values()) {
    if (cutaway && Math.hypot(...point) < 1) inner.push(point);
    else outer.push(point);
  }
  const outline = [...outer.sort(byAngle), ...inner.sort(byAngle).reverse()];
  for (const patch of polygonClipping.difference(poly(outline), poly(hit))) {
    const rings = patch.map(loop => loop.slice(0, -1).map(([x, z]) => new THREE.Vector2(x, z)));
    const triangles = THREE.ShapeUtils.triangulateShape(rings[0], rings.slice(1));
    const nodes = rings.flat();
    for (const triangle of triangles) for (const k of triangle) {
      xyz.push(nodes[k].x, level, -nodes[k].y);
      normals.push(0, 1, 0);
    }
  }
  pool.geometry.dispose();
  pool.geometry = new THREE.BufferGeometry();
  pool.geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  pool.geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
}

// Find possible patches on the faces of extruded parts, including baked
// BufferGeometry with no shape metadata. Compare in the plate's local frame,
// on both sides, so turning a model over or moving the camera cannot hide one.
// Genuine bosses, straps and pins can also overhang. Inspect each candidate
// against its engraving before deciding whether to change anything.
import * as THREE from 'three';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { expandIds, loadProductionModel } from './screen-disconnected-parts.mjs';
import { disposeMovementModel } from '../src/simulation/dispose-model.js';

function role(mesh) {
  for (let node = mesh; node; node = node.parent) {
    if (node.userData.role || node.name) return node.userData.role || node.name;
  }
  return mesh.geometry.type;
}

// Two parallel caps. A box may be an attachment but isn't the pierced or
// profiled parent plate sought here. Include shapes extruded along X or Y.
function capAxis(geometry) {
  const pos = geometry.attributes.position;
  if (pos.count < 30 || geometry.type === 'BoxGeometry') return;
  const { min, max } = geometry.boundingBox;
  for (const axis of ['z', 'y', 'x']) {
    const span = max[axis] - min[axis];
    if (span <= 0) continue;
    const k = 'xyz'.indexOf(axis);
    let i = 0;
    for (; i < pos.count; i++) {
      const x = pos.getComponent(i, k);
      if (Math.min(x - min[axis], max[axis] - x) > span * 1e-5) break;
    }
    if (i === pos.count) return axis;
  }
}

// Rasterize the projected triangles in a small window around the attachment.
// A bounding box test alone would count a pin inside an empty bore as a patch.
function footprint(geometry, transform, bounds, resolution = 64) {
  const mask = new Uint8Array(resolution * resolution);
  const sx = resolution / (bounds.max.x - bounds.min.x);
  const sy = resolution / (bounds.max.y - bounds.min.y);
  const { index, attributes: { position } } = geometry;
  const point = (v, i) => {
    v.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(transform);
    v.x = (v.x - bounds.min.x) * sx - .5;
    v.y = (v.y - bounds.min.y) * sy - .5;
  };
  const a = new THREE.Vector3(), b = a.clone(), c = a.clone();
  const edge = (p, q, x, y) => (q.x - p.x) * (y - p.y) - (q.y - p.y) * (x - p.x);
  for (let i = 0; i + 2 < (index?.count ?? position.count); i += 3) {
    point(a, i); point(b, i + 1); point(c, i + 2);
    const sign = Math.sign(edge(a, b, c.x, c.y));
    if (!sign) continue;
    const x0 = Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x)));
    const x1 = Math.min(resolution - 1, Math.floor(Math.max(a.x, b.x, c.x)));
    const y0 = Math.max(0, Math.ceil(Math.min(a.y, b.y, c.y)));
    const y1 = Math.min(resolution - 1, Math.floor(Math.max(a.y, b.y, c.y)));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (sign * edge(a,b,x,y) >= 0 && sign * edge(b,c,x,y) >= 0 && sign * edge(c,a,x,y) >= 0)
        mask[y * resolution + x] = 1;
    }
  }
  return mask;
}

export function screenPlateOverhangs(model) {
  const { root } = model;
  root.updateMatrixWorld(true);
  const meshes = [], bounds = new THREE.Box3();
  root.traverseVisible(mesh => {
    if (!mesh.isMesh || mesh.isInstancedMesh || !mesh.geometry.attributes.position) return;
    if (![mesh.material].flat().some(m => m.visible && m.colorWrite && m.opacity > .05)) return;
    const g = mesh.geometry;
    g.computeBoundingBox();
    const box = g.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
    bounds.union(box);
    meshes.push({ mesh, box, poses: [mesh.matrixWorld.clone()], axis: capAxis(g) });
  });
  const diagonal = bounds.getSize(new THREE.Vector3()).length();
  const period = root.userData.animationTiming?.authoredCyclePeriod ?? 6;
  let time = 0;
  for (const phase of [.137, .361]) {
    const next = period * phase;
    model.update?.(next, next - time);
    time = next;
    root.updateMatrixWorld(true);
    for (const part of meshes) part.poses.push(part.mesh.matrixWorld.clone());
  }
  const hits = [];
  let plates = 0;
  for (const host of meshes) {
    if (!host.axis || host.box.getSize(new THREE.Vector3()).length() < .075 * diagonal) continue;
    const align = new THREE.Matrix4();
    if (host.axis === 'x') align.makeRotationY(Math.PI/2);
    if (host.axis === 'y') align.makeRotationX(Math.PI/2);
    const face = host.mesh.geometry.boundingBox.clone().applyMatrix4(align);
    const size = face.getSize(new THREE.Vector3());
    if (size.z > .45 * Math.max(size.x, size.y)) continue;
    plates++;
    const into = host.poses.map(m => align.clone().multiply(m.clone().invert()));
    const tolerance = .025 * size.z;
    const near = host.box.clone().expandByScalar(tolerance * host.poses[0].getMaxScaleOnAxis());
    for (const other of meshes) {
      if (other === host || !near.intersectsBox(other.box)) continue;
      const rel = into[0].clone().multiply(other.poses[0]);
      const box = other.mesh.geometry.boundingBox.clone().applyMatrix4(rel);
      const span = box.getSize(new THREE.Vector3());
      if (span.x * span.y < .0002 * size.x * size.y || span.x * span.y > .5 * size.x * size.y) continue;
      if (box.min.z > face.max.z + tolerance || box.max.z < face.min.z - tolerance) continue;
      const back = face.min.z - box.min.z, front = box.max.z - face.max.z;
      if (Math.max(back, front) < .05 * size.z || Math.min(back, front) > tolerance) continue;
      if (!into.every((m,i) => m.clone().multiply(other.poses[i]).elements.every((v,k) => Math.abs(v - rel.elements[k]) < 1e-5))) continue;
      const base = footprint(host.mesh.geometry, align, box);
      const patch = footprint(other.mesh.geometry, rel, box);
      let shared = 0, exposed = 0;
      for (let i = 0; i < base.length; i++) if (patch[i]) {
        if (base[i]) shared++;
        else exposed++;
      }
      if (shared < 20 || exposed < 20) continue;
      const percentOutside = Math.round(100 * exposed / (shared + exposed));
      if (percentOutside < 5 || percentOutside > 95) continue;
      hits.push({ plate: role(host.mesh), attachment: role(other.mesh), side: back > front ? '-' : '+',
        axis: host.axis, percentOutside });
    }
  }
  return { meshes: meshes.length, plates, hits };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // Emit one JSON record per movement. Use --expose-gc on full catalogue runs.
  const fetch = globalThis.fetch;
  for (const id of expandIds(process.argv[2] ?? '1-507')) {
    let model;
    try {
      model = await loadProductionModel(id);
      console.log(JSON.stringify({ id, ...screenPlateOverhangs(model) }));
    } finally {
      globalThis.fetch = fetch;
      if (model) disposeMovementModel(model);
    }
    globalThis.gc?.();
  }
}

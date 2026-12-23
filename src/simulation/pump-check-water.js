import * as THREE from 'three';
import {latheSectionGeometry} from './cutaway-section.js';
import {waterStreamMaterial} from './water-stream.js';
import {waterVolumeMaterial} from './water-volume.js';

// Pumps 448–451. Keep the water just behind the section and inside the
// polygonal bores. The extra radial clearance allows for chord sag and the
// setback of the back half of each column.
export const CHECK_GAP = 0.006;
const CLEAR = 0.014;

// A stepped column with a moving end. Only the vertices belonging to the
// piston end move. In particular the shoulder under 448's head and the
// depth of the bore in the bucket both remain fixed throughout the stroke.
export function movingColumn(mesh, profile, follows) {
  mesh.geometry.dispose();
  const geometry = latheSectionGeometry(profile, {segments: 96}).translate(0, 0, -CHECK_GAP);
  mesh.geometry = geometry;
  mesh.material = waterVolumeMaterial({opacity: 0.28});
  mesh.userData.cutawaySection = true;
  const points = geometry.attributes.position;
  const moving = [];
  for (let i = 0; i < points.count; i++) {
    const y = points.getY(i);
    if (follows(y)) moving.push([i, y]);
  }
  return displacement => {
    for (const [i, y] of moving) points.setY(i, y + displacement);
    points.needsUpdate = true;
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
  };
}

// A sectioned column swept up an optional planar elbow and through a turned
// check housing. Each row is [y, radius] in the vertical part. A pair of
// rows at the same height makes a shoulder, e.g. where the seat narrows the
// flow. All rings share a boundary, including where the elbow meets the bell.
export function checkWater(mesh, profile, {curve, radius, mouth, steps = 72} = {}) {
  const rings = [];
  if (curve) {
    for (let i = 0; i <= steps; i++) {
      const p = curve.getPointAt(i / steps), t = curve.getTangentAt(i / steps);
      // The following turned body starts on a horizontal ring.
      if (i === steps && profile.length) t.set(0, 1, 0);
      rings.push([p.x, p.y, radius, t.y, -t.x]);
    }
  }
  const axis = rings.at(-1)?.[0] ?? 0;
  for (const [y, r] of profile) rings.push([axis, y, r, 1, 0]);
  // The closed pipe has no air interface. Carry the shared streaks through
  // it on the same submerged material as the cylinder.
  const material = waterVolumeMaterial({opacity: 0.30});
  const textures = waterStreamMaterial();
  material.map = textures.map;
  material.normalMap = textures.normalMap;
  material.normalScale.setScalar(0.1);
  textures.dispose();
  const positions = [], uv = [], indices = [];
  const segments = 32;
  const vertex = (row, across, depth, u, v) => {
    const [x, y, r, nx, ny] = row;
    const index = positions.length / 3;
    // A side branch begins on the cylindrical chamber, not at a flat
    // end. Its cut edge butts against the chamber's cut without overlap.
    const px = mouth && row === rings[0]
      ? mouth.axis + Math.sign(mouth.radius) * Math.sqrt(mouth.radius ** 2 - (r * depth) ** 2)
      : x + nx * r * across;
    positions.push(px, y + ny * r * across, -CHECK_GAP - r * depth);
    uv.push(u, v);
    return index;
  };
  let previous, v = 0;
  for (let i = 0; i < rings.length; i++) {
    const row = rings[i], prior = rings[i-1];
    const distance = i ? Math.hypot(row[0] - prior[0], row[1] - prior[1]) : 0;
    // Volume coordinate along the pipe. A wider housing slows the streaks.
    if (i) v += distance * (row[2] ** 2 + row[2] * prior[2] + prior[2] ** 2) / (3 * 0.40 ** 2);
    const start = positions.length / 3;
    for (let j = 0; j <= segments; j++) {
      const angle = Math.PI * j / segments;
      const k = vertex(row, Math.cos(angle), Math.sin(angle), 3 * j / segments, v);
      if (i && j) {
        const p = previous + j;
        indices.push(p-1, p, k, p-1, k, k-1);
      }
    }
    // Separate normals at the flat cut and the two end caps.
    const left = vertex(row, -1, 0, 0, v);
    vertex(row, 1, 0, 2, v);
    if (distance) {
      const a = previous + segments + 1;
      indices.push(a, a+1, left+1, a, left+1, left);
    }
    if ((!i && !mouth) || i === rings.length - 1) {
      const center = vertex(row, 0, 0, 1, v);
      for (let j = 0; j <= segments; j++) {
        const angle = Math.PI * j / segments;
        const k = vertex(row, Math.cos(angle), Math.sin(angle), 1 + Math.cos(angle), v + Math.sin(angle));
        if (j) indices.push(center, i ? k-1 : k, i ? k : k-1);
      }
    }
    previous = start;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  mesh.geometry.dispose();
  mesh.geometry = geometry;
  mesh.material = material;
  mesh.userData.cutawaySection = true;
  mesh.castShadow = mesh.receiveShadow = false;
}

// The taper meets the underside of the seat. Only the water in its bore
// continues up to the flap.
export function suctionCheckWater(mesh, pipe, top, topRadius, seatRadius) {
  const low = -pipe.height / 2 + CHECK_GAP, high = top - CHECK_GAP;
  checkWater(mesh, [
    [low, pipe.radiusBottom - 0.045 - CLEAR],
    [high, topRadius - 0.045 - CLEAR],
    [high, seatRadius - CLEAR],
    [top + 0.10 - CHECK_GAP, seatRadius - CLEAR],
  ]);
}

// Scroll by piston displacement only during the stroke that opens this
// check. Integer repeats make the return stroke and cycle boundary seamless.
export function pumpFlow(data) {
  // 451 starts on delivery, half a cycle ahead of the other pumps.
  const high = data.stateAtInputAngle(Math.PI / 2).pistonY;
  const low = data.stateAtInputAngle(3 * Math.PI / 2).pistonY;
  return (state, suction, delivery, onDownstroke) => {
    const stroke = THREE.MathUtils.clamp((state.pistonY - low) / (high - low), 0, 1);
    const up = state.phase < 0.25 || state.phase >= 0.75;
    const move = (mesh, offset) => {
      mesh.material.map.offset.y = mesh.material.normalMap.offset.y = -3 * offset;
    };
    move(suction, up ? stroke : 0);
    if (delivery) move(delivery, onDownstroke ? (up ? 0 : 1 - stroke) : (up ? stroke : 0));
  };
}

// The scene's generic shadow pass also marks the transparent volumes.
// Keep those out of the shadow map even as a piston moves.
export function finishPumpWater(model) {
  const b = model.root.userData.blocks;
  for (const mesh of [b.cylinderWater, b.lowerChamberWater, b.upperChamberWater,
    b.suctionWater, b.deliveryWater, b.pumpDeliveryWater, b.chamberWater,
    b.selectedOutletWater, b.alternativeOutletWater, b.spill]) {
    if (!mesh) continue;
    mesh.castShadow = mesh.receiveShadow = false;
    mesh.userData.noShadow = true;
    if (mesh.userData.cutawaySection) mesh.material.side = THREE.DoubleSide;
  }
  if (b.chamberWater) b.chamberWater.material.opacity = .34;
  return model;
}

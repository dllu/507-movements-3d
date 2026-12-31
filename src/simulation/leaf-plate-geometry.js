import * as THREE from 'three';
import { plate, poly } from './finite-plate-geometry.js';

// Extruding the whole leaf triangulates its broad faces across distant
// stations. Those long, thin triangles can turn inside out during bending.
// Keep the external edge walls and tile the faces across the strip instead.
// A rigid stock or a rounded tip can close either end of the strip.
export function leafPlateGeometry(outline, sections, caps, low, high) {
  const shell = plate(outline, low, high);
  const faces = [...caps];
  for (let i = 1; i < sections.length; i += 1) {
    const [a, b] = sections[i - 1], [c, d] = sections[i];
    faces.push(...poly([a, c, d, b]));
  }
  const panels = plate(faces, low, high);
  const vertices = [];
  for (const part of [shell, panels]) {
    const p = part.attributes.position;
    for (let i = 0; i < p.count; i += 3) {
      const flat = p.getZ(i) === p.getZ(i + 1) && p.getZ(i) === p.getZ(i + 2);
      if (flat === (part === panels)) {
        for (let j = i; j < i + 3; j += 1) vertices.push(p.getX(j), p.getY(j), p.getZ(j));
      }
    }
    part.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  geometry.userData.plate = shell.userData.plate;
  return geometry;
}

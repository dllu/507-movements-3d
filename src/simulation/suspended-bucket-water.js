import * as THREE from 'three';

// Buckets tipped in the plane of the drawing (441, 459). Each straight
// generator of the tapered wall cuts the horizontal free surface once.
// Only sweep the wet arc of the floor when the high side has run dry.
const sides = 40;
export function bucketLoadGeometry() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(2 * sides * 3), 3));
  const indices = [];
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    indices.push(i, sides + i, sides + j, i, sides + j, j);
    if (i > 0 && j) indices.push(0, i, j, sides, sides + j, sides + i);
  }
  geometry.setIndex(indices);
  return geometry;
}

export function fillSuspendedBucket(mesh, shape, tilt, fraction) {
  const { floor, rim, floorRadius, rimRadius, fullRise } = shape;
  const s = Math.sin(tilt), c = Math.cos(tilt);
  const bottom = c * floor - Math.abs(s) * floorRadius;
  const lip = c * rim - Math.abs(s) * rimRadius;
  const level = Math.min(lip, bottom + fraction * fullRise);
  mesh.rotation.z = -tilt;
  mesh.visible = fraction > 0.01 && level > bottom + 1e-5;
  if (!mesh.visible) return;

  const slope = (rimRadius - floorRadius) / (rim - floor);
  const whole = level >= c * floor + Math.abs(s) * floorRadius;
  const span = whole ? Math.PI : Math.acos((c * floor - level) / (Math.abs(s) * floorRadius));
  const centre = s > 0 ? Math.PI : 0;
  const p = mesh.geometry.attributes.position;
  for (let i = 0; i < sides; i++) {
    const angle = centre + span * (2 * i / (whole ? sides : sides - 1) - 1);
    const x = Math.cos(angle), z = Math.sin(angle);
    const y0 = c * floor + s * x * floorRadius;
    const h = Math.max(0, (level - y0) / (c + s * slope * x));
    const r = floorRadius + h * slope;
    p.setXYZ(i, c * x * floorRadius - s * floor, y0, z * floorRadius);
    p.setXYZ(sides + i, c * x * r - s * (floor + h), level, z * r);
  }
  p.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
  mesh.geometry.computeBoundingSphere();
}

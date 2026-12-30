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

// Capacity as a fraction of the upright frustum. Integrate the dry
// circular segments from the low rim down to the first entirely wet
// cross-section. Scaling the interval this way also resolves small tips.
export function suspendedCapacity({ floor, rim, floorRadius: a, rimRadius: b }, tilt) {
  const h = rim - floor, k = b - a, angle = Math.abs(tilt);
  if (angle < 1e-9) return 1;
  if (angle >= Math.atan2(h, k)) return 0;
  const slope = h / Math.tan(angle), slices = 32;
  const step = Math.min(1, 2 * b / (slope + k)) / slices;
  let dry = 0;
  for (let i = 0; i < slices; i++) {
    const u = (i + .5) * step, r = b - k*u;
    const d = THREE.MathUtils.clamp(slope*u - b, -r, r);
    dry += r*r*Math.acos(d/r) - d*Math.sqrt(Math.max(0, r*r - d*d));
  }
  return Math.max(0, 1 - dry * step * 3 / (Math.PI * (a*a + a*b + b*b)));
}

export function fillSuspendedBucket(mesh, shape, tilt, fraction) {
  const { floor, rim, floorRadius, rimRadius } = shape;
  const s = Math.sin(tilt), c = Math.cos(tilt);
  const bottom = c * floor - Math.abs(s) * floorRadius;
  const lip = c * rim - Math.abs(s) * rimRadius;
  // These buckets fill upright and begin tipping brim-full. During
  // discharge their payload is limited by the low rim at every tilt.
  const radius = Math.cbrt(floorRadius**3 + fraction * (rimRadius**3 - floorRadius**3));
  const level = Math.abs(s) > 1e-9 ? lip
    : floor + (rim-floor) * (radius-floorRadius) / (rimRadius-floorRadius);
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

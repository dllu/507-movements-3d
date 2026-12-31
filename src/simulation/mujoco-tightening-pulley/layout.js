import * as THREE from 'three';
import { smoothStep01 } from '../primitives.js';
import { circularRopeArc } from '../rope-kinematics.js';

export const period = 10;
export const driverSpeed = 1.35;
export const release = 3;
export const pickup = 8.5;
export const ropeRadius = 0.045;
const lift = ropeRadius + 0.003;
export const driverRadius = 0.888 + lift;
export const drivenRadius = 0.628 + lift;
export const idlerRadius = 0.358 + lift;
export const runningSpeed = driverSpeed * driverRadius;
const axis = new THREE.Vector3(0, 0, 1);

// External common tangent between the wheels, internal tangents at B.
function tangent(a, b, ra, rb, senseA, senseB) {
  const direction = b.clone().sub(a);
  const separation = direction.length();
  direction.divideScalar(separation);
  const opposite = senseA * senseB;
  const projection = (ra - opposite * rb) / separation;
  const normal = direction.clone().multiplyScalar(projection)
    .addScaledVector(axis.clone().cross(direction), -senseA * Math.sqrt(1 - projection ** 2));
  const start = a.clone().addScaledVector(normal, ra);
  const end = b.clone().addScaledVector(normal, opposite * rb);
  return new THREE.LineCurve3(start, end);
}

export function tighteningPulleyLayout() {
  const top = new THREE.Vector3(0, 2.35, 0);
  const bottom = new THREE.Vector3(0.20, -2.35, 0);
  const pivot = new THREE.Vector3(-1.57, -0.78, -0.25);
  const sourceIdler = new THREE.Vector3(-0.46, -0.34, 0);
  const armLength = Math.hypot(sourceIdler.x - pivot.x, sourceIdler.y - pivot.y);
  const pressed = Math.atan2(sourceIdler.y - pivot.y, sourceIdler.x - pivot.x);
  // Pull B well clear of the rebounding rope. The return stroke is gentler.
  const engagementAt = t => 1 - smoothStep01(Math.min((t - release) / 0.75, (pickup - t) / 1.1));
  const idlerAt = t => {
    const angle = THREE.MathUtils.lerp(1.66, pressed, engagementAt(t));
    return new THREE.Vector3(pivot.x + armLength * Math.cos(angle), pivot.y + armLength * Math.sin(angle), 0);
  };

  const outward = tangent(top, bottom, driverRadius, drivenRadius, -1, -1);
  const incoming = tangent(bottom, sourceIdler, drivenRadius, idlerRadius, -1, 1);
  const outgoing = tangent(sourceIdler, top, idlerRadius, driverRadius, 1, -1);
  const wrap = (center, from, to) => circularRopeArc(center, from.v2, to.v1, axis, from.getTangent(1));
  const bottomArc = wrap(bottom, outward, incoming);
  const idlerArc = wrap(sourceIdler, incoming, outgoing);
  const topArc = wrap(top, outgoing, outward);
  const curve = new THREE.CurvePath();
  for (const part of [outward, bottomArc, incoming, idlerArc, outgoing, topArc]) curve.add(part);
  return {top, bottom, pivot, sourceIdler, armLength, engagementAt, idlerAt, curve, bottomArc, idlerArc, topArc,
    driverRadius, drivenRadius, idlerRadius, ropeRadius};
}

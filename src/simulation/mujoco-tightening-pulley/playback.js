import * as THREE from 'three';
import { makeTighteningPulleyAssembly, TangentCubicBezierCurve3 } from '../authored-belts.js';
import { decodeArray } from '../baked/mujoco-bake-format.js';
import { setSpin } from '../primitives.js';
import { tighteningPulleyLayout, period, driverSpeed, runningSpeed, drivenRadius, idlerRadius } from './layout.js';
import motion from './motion.js';

const {start, fps, track} = motion;
const frames = track.length / track.width;
const times = Float64Array.from({length: frames}, (_, i) => start + i / fps);
const values = Float64Array.from(decodeArray(track));
const rates = [-runningSpeed / drivenRadius, runningSpeed / idlerRadius, runningSpeed];
const axis = new THREE.Vector3(0, 0, 1);

// Uniform Catmull-Rom knots as tangent-continuous cubic segments. Remove
// the small total-length drift of the compliant, chordal physics model.
function ropeCurve(row, length) {
  const count = (row.length - 3) / 2;
  const points = Array.from({length: count}, (_, i) => new THREE.Vector3(row[3 + 2*i], row[4 + 2*i], 0));
  const offsets = points.map((_, i) => points[(i+1) % count].clone()
    .sub(points[(i+count-1) % count]).multiplyScalar(1/6));
  const curve = new THREE.CurvePath();
  points.forEach((p, i) => {
    const j = (i + 1) % count;
    const part = new TangentCubicBezierCurve3(p, p.clone().add(offsets[i]), points[j].clone().sub(offsets[j]), points[j]);
    part.arcLengthDivisions = 12;
    curve.add(part);
  });
  const scale = length / curve.getLength();
  for (const part of curve.curves) {
    // v3 is the following segment's v0.
    for (const p of [part.v0, part.v1, part.v2]) p.multiplyScalar(scale);
  }
  for (const part of curve.curves) part.updateArcLengths();
  curve.updateArcLengths();
  return curve;
}

export function makeTensionerMotion(layout) {
  const interpolant = new THREE.CubicInterpolant(times, values, track.width);
  interpolant.settings = {endingStart: THREE.ZeroSlopeEnding, endingEnd: THREE.ZeroSlopeEnding};
  // Use the same spline representation on both sides of each handoff.
  const length = layout.curve.getLength();
  const steady = ropeCurve(values.subarray(0, track.width), length);
  return time => {
    const cycle = Math.floor(time / period), t = time - cycle * period;
    const dynamic = t > start && t < times.at(-1);
    const h = 0.0001;
    const before = interpolant.evaluate(t - h).slice(0, 3);
    const after = interpolant.evaluate(t + h);
    const speeds = rates.map((rate, i) => rate + (after[i] - before[i]) / (2*h));
    const row = interpolant.evaluate(t);
    // Accumulate turns and material travel across the seam, even for seeks.
    const position = rates.map((rate, i) => rate * time + row[i] + cycle * values[values.length - track.width + i]);
    const curve = dynamic ? ropeCurve(row, length) : steady;
    return {curve, dynamic, center: layout.idlerAt(t), engagement: layout.engagementAt(t), position, speeds};
  };
}

export function createTighteningPulley(movement) {
  if (movement.id !== 5) return null;
  const layout = tighteningPulleyLayout();
  const root = makeTighteningPulleyAssembly(layout);
  const {driver, driven, idler, idlerPin, pivotPin, arm, belt} = root.userData.blocks;
  const {pivot, driverRadius} = layout;
  const sample = makeTensionerMotion(layout);
  root.userData.fidelity = 'authored';
  root.userData.simulationBackend = 'baked-mujoco';
  root.userData.minimumDisplayCycleSeconds = 5.5;
  const update = time => {
    const {curve, dynamic, center, engagement, position, speeds} = sample(time);
    const [drivenAngle, idlerAngle, beltDistance] = position;
    const [drivenAngularSpeed, idlerAngularSpeed, beltSpeed] = speeds;
    idler.position.copy(center);
    idlerPin.position.copy(center).setZ(-0.08);
    arm.userData.setEndpoints(pivot, center.clone().setZ(pivot.z));
    const armAngle = Math.atan2(center.y - pivot.y, center.x - pivot.x);
    for (const joint of arm.children.slice(1)) joint.quaternion.copy(arm.children[0].quaternion);
    setSpin(idlerPin, armAngle);
    setSpin(pivotPin, armAngle);
    setSpin(driver, -time * driverSpeed);
    setSpin(driven, drivenAngle);
    setSpin(idler, idlerAngle);
    if (belt.userData.curve !== curve) belt.userData.setCurve(curve);
    belt.userData.updateDistance(beltDistance);

    // The steady wraps have known pitch circles. During release there can
    // be partial contact or lift-off, so report measured proximity instead.
    root.userData.beltContacts = [
      [driver, driverRadius, layout.topArc],
      [driven, drivenRadius, layout.bottomArc],
      [idler, idlerRadius, layout.idlerArc],
    ].flatMap(([object, radius, arc]) => {
      if (!dynamic) return [{object, radius, axis, arc}];
      const gap = Math.min(...curve.curves.map(part => part.v0.distanceTo(object.position))) - radius;
      return gap < 0.008 ? [{object, radius, axis, gap}] : [];
    });
    // The recorded angle is quantized. Ignore sub-quantum speed noise at rest.
    const transmission = Math.abs(drivenAngularSpeed) < track.quantum * fps * 2 ? 0
      : THREE.MathUtils.clamp(-drivenAngularSpeed * drivenRadius / runningSpeed, 0, 1);
    root.userData.kinematics = {
      beltCount: 1, beltLength: curve.getLength(), beltSpeed, beltDistance,
      drivenAngularSpeed, idlerAngularSpeed, driverAngularSpeed: -driverSpeed,
      driverRadius, drivenRadius, mainPitchRadius: driverRadius,
      engagement, hasIdlerContact: root.userData.beltContacts.some(c => c.object === idler), idlerCenter: center,
      idlerPitchRadius: idlerRadius, isTransmitting: transmission > 1e-3, transmission,
    };
  };
  update(0);
  return {root, update, cameraDirection: new THREE.Vector3(0.3, 0.15, 10)};
}

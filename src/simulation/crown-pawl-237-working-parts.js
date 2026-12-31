import * as THREE from 'three';
import { crown237Return as bake } from './baked/crown-pawl-237-return.js';
import { tangentNormal } from './tangent-profile.js';
import { plate, ring, turned } from './finite-plate-geometry.js';
export { crown237Return } from './baked/crown-pawl-237-return.js';
const values = bake.samples, count = values.length - 1, step = bake.armSwing / count;
const slopes = values.map((v, i) => {
  if (i === 0) return 0;
  // The wheel is still on the ramp at arm reversal. Travel speed
  // vanishes there, but the geometric slope of the ramp does not.
  if (i === count) return (v - values[i - 1]) / step;
  const a = (v - values[i - 1]) / step, b = (values[i + 1] - v) / step;
  return a * b > 0 ? 2 * a * b / (a + b) : 0;
});
export function crown237LiftAtTravel(travel) {
  const x = THREE.MathUtils.clamp(travel / step, 0, count), i = Math.min(count - 1, Math.floor(x)), t = x - i;
  const a = values[i], b = values[i + 1], u = slopes[i] * step, v = slopes[i + 1] * step;
  const liftAngle = (2*t**3-3*t*t+1)*a + (t**3-2*t*t+t)*u + (-2*t**3+3*t*t)*b + (t**3-t*t)*v;
  const derivativePerTravel = ((6*t*t-6*t)*a+(3*t*t-4*t+1)*u+(-6*t*t+6*t)*b+(3*t*t-2*t)*v)/step;
  let mode = 'pawl-climbing-crown-ramp';
  if (travel < bake.startTravel) mode = 'clear-over-low-crown-ramp';
  else if (travel >= bake.landTravel) mode = 'pawl-riding-next-crown-ramp';
  else if (travel > bake.peakTravel) mode = 'pawl-prescribed-crest-clearance-and-drop';
  else if (travel >= bake.crestTravel) mode = 'pawl-edge-riding-crown-crest';
  const onRamp = mode === 'pawl-climbing-crown-ramp' || mode === 'pawl-riding-next-crown-ramp';
  const witness = onRamp ? bake.witnesses.findLast(([start]) => start <= Math.round(x)) : null;
  return { liftAngle, derivativePerTravel, mode, witness };
}

// With the wheel held, approach is the same lower ramp traversed backwards.
export function crown237ApproachLiftAtTravel(travel) {
  const lift = crown237LiftAtTravel(bake.overtravel - travel);
  return {...lift, derivativePerTravel: -lift.derivativePerTravel, mode: 'pawl-riding-down-ramp-into-root'};
}

export function crown237Triangles(wheel) {
  const teeth = wheel.userData.crownTeeth.map(tooth => {
    const g = tooth.geometry, p = g.attributes.position, ix = g.index, result = [];
    for (let i = 0; i < ix.count; i += 3) result.push(new THREE.Triangle(...[0,1,2].map(k => new THREE.Vector3().fromBufferAttribute(p, ix.getX(i+k)))));
    return result;
  });
  return teeth.map((_, i) => [...teeth[(i + teeth.length - 1) % teeth.length], ...teeth[i], ...teeth[(i + 1) % teeth.length]]);
}
export function crown237Closest(center, triangles) {
  const point = new THREE.Vector3(), nearest = new THREE.Vector3(); let distance = Infinity;
  for (const triangle of triangles) {
    triangle.closestPointToPoint(center, point); const value = point.distanceToSquared(center);
    if (value < distance) { distance = value; nearest.copy(point); }
  }
  return { point: nearest, distance: Math.sqrt(distance), normal: center.clone().sub(nearest).normalize() };
}
export function installCrown237Parts(root) {
  const b = root.userData.blocks, g = root.userData.geometry;
  const replace = (mesh, geometry) => { mesh.geometry.dispose(); mesh.geometry = geometry; };
  // A broad curved shoulder ends in a short straight driving edge.
  // Two circular flanks run tangent to the round toe. The upper ends
  // finish within the eye wall, outside the shaft passage.
  const radius = g.armPawlPivotRadius, tip = g.pawlTipTangent;
  const face = Math.atan2(tip, radius) - g.faceContactOffset;
  const r = g.pawlNoseRadius / Math.cos(face);
  const toe = [tip, g.pawlTipVertical, r];
  const outer = [-0.12, -0.21, -tip + r - 0.12];
  const inner = [-0.13, -0.24, -0.155];
  const arc = ([y, z, rad], from, to, n) => Array.from({length: n + 1}, (_, i) => {
    const a = from + (to - from) * i / n;
    return [y + rad * Math.cos(a), z + rad * Math.sin(a)];
  });
  const heel = tangentNormal(toe, inner);
  const outline = [
    ...arc(outer, Math.PI / 2, Math.PI, 36),
    ...arc(toe, Math.PI, heel + 2 * Math.PI, 64),
    ...arc(inner, heel, -Math.PI / 2, 32),
  ];
  const body = plate([[outline]], -g.pawlWidth / 2, g.pawlWidth / 2);
  body.applyMatrix4(new THREE.Matrix4().set(0,0,1,0, 1,0,0,0, 0,1,0,0, 0,0,0,1));
  // Match the radial face across the full width of the pawl.
  const points = body.attributes.position;
  for (let i = 0; i < points.count; i++) {
    points.setY(i, points.getY(i) * (radius + points.getX(i)) / radius);
  }
  body.computeVertexNormals();
  body.computeBoundingBox();
  body.computeBoundingSphere();
  replace(b.pawlBody, body);
  b.pawlNose.visible = false; b.pawlNose.userData.hiddenReason = 'the nose is the rounded end of the pawl plate';
  b.pawlIndicator.visible = false;
  // Radial hinge:
  // Bored eye around a distinct arm-fixed pin.
  replace(b.pawlHingeBarrel, new THREE.CylinderGeometry(0.10, 0.10, 0.26, 48));
  replace(b.pawlHingeRing, ring(0.104, 0.165, -0.085, 0.085, 64));
  // Open cup: a thin wall under the rim teeth and a thin floor at the bottom,
  // bored for the output shaft (profile is [axial, radial]).
  const floor = 0.08, low = -g.wheelBodyThickness;
  replace(b.crownWheelBody, turned([[low, 0.104], [low, g.wheelOuterRadius], [0, g.wheelOuterRadius], [0, g.wheelInnerRadius],
    [low + floor, g.wheelInnerRadius], [low + floor, 0.104]], 192));
  b.crownWheelBody.rotation.x = 0; b.crownWheelBody.position.z = 0;
  // Brown draws no hub, face ring, bearing collar, white indices or contact markers.
  for (const part of [b.crownWheelIndicator, b.crownWheelHub, b.crownWheel.userData.faceInset, b.outputBearing,
    b.armIndicator, b.driveContactMarker, b.rampContactMarker]) {
    part.visible = false; part.userData.hiddenReason = 'not drawn on plate 237';
  }
  // The shaft rises through the floor bore; the stud continues from the floor to the arm boss.
  const shaftMesh = shaft => shaft.userData.rotor.children.find(o => o.isMesh);
  shaftMesh(b.outputShaft).geometry.dispose();
  // Shaft top and stud foot stop 0.01 apart inside the floor bore.
  const shaftTop = low + floor - 0.04, studFoot = low + floor - 0.03;
  // Keep Brown's exposed shaft length below the near side of the cup.
  const shaftBottom = -2.96;
  b.outputShaft.userData.length = shaftTop - shaftBottom;
  shaftMesh(b.outputShaft).geometry = new THREE.CylinderGeometry(0.1, 0.1, shaftTop - shaftBottom, 32);
  b.outputShaft.position.y = (shaftBottom + shaftTop) / 2;
  shaftMesh(b.armFulcrumShaft).geometry.dispose();
  const studTop = g.armPivotHeight + 0.29;
  b.armFulcrumShaft.userData.length = studTop - studFoot;
  shaftMesh(b.armFulcrumShaft).geometry = new THREE.CylinderGeometry(0.075, 0.075, studTop - studFoot, 32);
  b.armFulcrumShaft.position.y = (studTop + studFoot) / 2;
  // Painted crest indices stay inside the ramp; they must not become obstacles.
  for (const tick of b.crownWheel.userData.driveFaceTicks) tick.visible = false;
  // The teeth carry their own exact normals (flat ramps and faces, round walls).
  root.userData.cameraFov = 8;
  root.userData.cameraDistanceScale = 0.94;
  root.userData.minimumDisplayCycleSeconds = g.cyclePeriod;
  root.userData.hideGround = true;
  root.userData.reconstructionNote = 'The level arm carries a short, curved pawl over 24 evenly spaced teeth. The tooth count and proportions are inferred from the engraving. The pawl advances the crown by one pitch, rises on the ramp and drops onto the next tooth. The return path is computed offline against the rigid plate and tooth surfaces. The drop timing is prescribed. Return bias, wheel holding, friction and impacts are not dynamically solved. The official page has no registered animation.';
  root.traverse(o => { for (const m of [].concat(o.material ?? [])) m.fog = false; });
}

export function fitCrown237(root, update) {
  const bounds = new THREE.Box3(), point = new THREE.Vector3();
  for (let i = 0; i <= 32; i++) {
    update(i * root.userData.geometry.cyclePeriod / 32); root.updateMatrixWorld(true);
    root.traverse(o => {
      if (!o.isMesh || !o.visible) return;
      const p = o.geometry.attributes.position;
      for (let j = 0; j < p.count; j++) bounds.expandByPoint(point.fromBufferAttribute(p, j).applyMatrix4(o.matrixWorld));
    });
  }
  root.userData.cameraFitBounds = bounds.expandByScalar(0.035);
  update(0);
}

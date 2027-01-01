import * as THREE from 'three';
import {boredLatheGeometry} from './bored-lathe-geometry.js';
import {addDrawingBoard} from './drawing-board-parts.js';

const turn = 2 * Math.PI, cordRadius = .012, pencilRadius = .053;
const cordZ0 = -.05, cordZ1 = .158;
const pinPitch = .07 + cordRadius + .0002;
const pencilPitch = pencilRadius + cordRadius + .0002;
// Normal to the thread at its fixed knot on the lower pin. Both wraps stay
// clockwise through the vertex. Neither picks up or sheds an entire turn.
const knotAngle = 4.4 + Math.PI / 2;
const BOARD_PAGE_TINT = 0xe8e5e5;

// The lower pin winds up thread as the pencil pays it out. The radius ratio
// was chosen to minimise the lateral error against Brown's ideal hyperbola.
// The return tangent runs parallel to the rule to a knot fixed on its end.
function unfolded(x, y, distanceToEnd, angle) {
  const length = Math.hypot(x, y);
  const offset = pinPitch - pencilPitch;
  // Use the upward vertical as the reference to avoid a branch cut at -pi.
  const normal = Math.PI - Math.atan2(x, y) - Math.asin(offset / length);
  const pinArc = pinPitch * (knotAngle - normal);
  const firstLength = Math.sqrt(length * length - offset * offset);
  const pencilArc = pencilPitch * (normal - angle);
  const total = pinArc + firstLength + pencilArc + distanceToEnd;
  return { normal, pinArc, firstLength, pencilArc, total };
}

function polar(center, radius, angle) {
  return center.clone().add(new THREE.Vector2(radius * Math.cos(angle), radius * Math.sin(angle)));
}

export function hyperbolaCordPath(state) {
  const {lowerFocus, ruleDirection, ruleAngle, ruleEnd, upperFocus} = state;
  const {ruleLength, vertexDistance} = state;
  // Set the fixed thread length at the given vertex. On the central pose the
  // focus-to-pencil distance and the difference of focal distances determine
  // the two straight ideal spans exactly.
  const planarLength = unfolded(0, upperFocus.y - lowerFocus.y - vertexDistance,
    ruleLength - vertexDistance, 0).total;
  let distance = state.pencilDistanceAlongRule;
  const pencilPoint = new THREE.Vector2();
  let route;
  for (let i = 0; i < 6; i++) {
    pencilPoint.copy(upperFocus).addScaledVector(ruleDirection, distance);
    route = unfolded(pencilPoint.x - lowerFocus.x, pencilPoint.y - lowerFocus.y,
      ruleLength - distance, ruleAngle);
    const residual = route.total - planarLength;
    if (Math.abs(residual) < 2e-14) break;
    if (i === 5) throw new Error('405 could not close the thread along the rule');
    // Interior tangencies cancel. Only the incident and outgoing directions
    // at the translated pencil contribute to d(length)/d(slide).
    distance -= residual / (Math.cos(route.normal - ruleAngle) - 1);
  }
  const {normal, pinArc, firstLength, pencilArc, total} = route;
  const slidingSpeed = (distance * Math.sin(normal - ruleAngle) - pencilPitch)
    / (1 - Math.cos(normal - ruleAngle)) * state.ruleAngularSpeed;
  const first = {
    start: polar(lowerFocus, pinPitch, normal),
    end: polar(pencilPoint, pencilPitch, normal),
    normal: new THREE.Vector2(Math.cos(normal), Math.sin(normal)),
    length: firstLength,
  };
  const second = {
    start: polar(pencilPoint, pencilPitch, ruleAngle),
    end: polar(ruleEnd, pencilPitch, ruleAngle),
    normal: new THREE.Vector2(Math.cos(ruleAngle), Math.sin(ruleAngle)),
    length: ruleLength - distance,
  };
  // A uniform rise per unit unfolded length gives C1 tangencies in space as
  // well as in plan, and separates the overlapping strands near the vertex.
  const lift = (point, s) => new THREE.Vector3(point.x, point.y,
    THREE.MathUtils.lerp(cordZ0, cordZ1, s / total));
  const entry = lift(first.end, pinArc + firstLength);
  const exit = lift(second.start, pinArc + firstLength + pencilArc);
  return {
    first, second, pencilPoint, slidingSpeed, angle: normal, sweep: ruleAngle - normal,
    knot: lift(polar(lowerFocus, pinPitch, knotAngle), 0),
    pinSweep: normal - knotAngle, pinPitch, pinArc, arcLength: pencilArc,
    start: lift(first.start, pinArc), entry, exit, end: lift(second.end, total),
    z1: entry.z, z2: exit.z, radius: pencilPitch, planarLength: total,
    visibleLength: Math.hypot(total, cordZ1 - cordZ0),
    fixedLength: Math.hypot(planarLength, cordZ1 - cordZ0),
  };
}

const wrapSteps = 96, sides = 12;
function wrapGeometry() {
  const geometry = new THREE.BufferGeometry();
  const count = (wrapSteps + 1) * (sides + 1);
  const indices = [];
  for (let i = 0; i < wrapSteps; i++) for (let j = 0; j < sides; j++) {
    const a = i * (sides + 1) + j, b = a + sides + 1;
    indices.push(a, a + 1, b, b, a + 1, b + 1);
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * count), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(3 * count), 3));
  geometry.setIndex(indices);
  return geometry;
}

function updateWrap(mesh, origin, radius, angle, sweep, z0, z1) {
  const { position, normal } = mesh.geometry.attributes;
  const radial = new THREE.Vector3(), tangent = new THREE.Vector3(), center = new THREE.Vector3();
  const binormal = new THREE.Vector3(), axis = new THREE.Vector3();
  for (let i = 0; i <= wrapSteps; i++) {
    const f = i / wrapSteps, theta = angle + sweep * f;
    radial.set(Math.cos(theta), Math.sin(theta), 0);
    tangent.set(-radius * radial.y * sweep, radius * radial.x * sweep, z1 - z0).normalize();
    binormal.crossVectors(tangent, radial);
    center.set(origin.x, origin.y, THREE.MathUtils.lerp(z0, z1, f)).addScaledVector(radial, radius);
    for (let j = 0; j <= sides; j++) {
      const index = i * (sides + 1) + j, phi = turn * j / sides;
      axis.copy(radial).multiplyScalar(Math.cos(phi)).addScaledVector(binormal, Math.sin(phi));
      normal.setXYZ(index, axis.x, axis.y, axis.z);
      axis.multiplyScalar(cordRadius).add(center);
      position.setXYZ(index, axis.x, axis.y, axis.z);
    }
  }
  position.needsUpdate = normal.needsUpdate = true;
  mesh.geometry.computeBoundingBox();
  mesh.geometry.computeBoundingSphere();
}

// Blend the straight working edge into the pivot eye and bore the entire
// plate at once. The thinner pencil puts the shank inside the axle radius.
function ruleGeometry(length, half) {
  const eye = .14, fillet = .07, edge = -pencilRadius, back = edge - .22;
  const cx = edge + fillet, cy = -Math.sqrt((eye + fillet) ** 2 - cx ** 2);
  const tangent = Math.atan2(cy, cx);
  const shape = new THREE.Shape();
  shape.moveTo(back, -length);
  shape.lineTo(back, 0);
  shape.absellipse(0, 0, -back, eye, Math.PI, Math.PI / 2, true);
  shape.absarc(0, 0, eye, Math.PI / 2, tangent, true);
  shape.absarc(cx, cy, fillet, tangent + Math.PI, Math.PI, false);
  shape.lineTo(edge, -length);
  shape.closePath();
  const bore = new THREE.Path();
  bore.absarc(0, 0, .074, 0, turn, false);
  shape.holes.push(bore);
  return new THREE.ExtrudeGeometry(shape, {
    depth: 2 * half, curveSegments: 32, bevelEnabled: false,
  }).translate(0, 0, -half);
}

export function installHyperbolaFiniteGeometry(root) {
  const b = root.userData.blocks, ruleZ = .255, half = .05;
  const {ruleLength} = root.userData.geometry;
  const replace = (mesh, geometry) => {
    mesh.geometry.dispose();
    mesh.geometry = geometry;
  };
  b.board.visible = b.boardFrame.visible = b.lowerThreadLoop.visible = false;
  b.rule.position.z = ruleZ;
  b.ruleBody.position.set(0, 0, 0);
  replace(b.ruleBody, ruleGeometry(ruleLength, half));
  b.ruleEye = b.ruleBody;
  for (const tick of b.ruleTicks) {
    tick.position.x = -.11 - pencilRadius;
    tick.position.z = half + .011;
  }
  b.ruleEndCap.position.x = -.13 - pencilRadius;
  replace(b.ruleEndCap, new THREE.BoxGeometry(.26, .18, .11));

  // The brass collars seat on the board. A narrower neck fits each blind
  // socket. The lower pin carries the wrap below the returning strand.
  for (const [pin, top] of [[b.upperFocusPin, ruleZ + half + .012], [b.lowerFocusPin, -.008]]) {
    const back = -.24;
    replace(pin.collar, boredLatheGeometry([
      {axial: -.244, radial: .169}, {axial: -.17, radial: .169},
      {axial: -.17, radial: .175}, {axial: -.087, radial: .175},
    ], .071, 64));
    pin.collar.position.z = -pin.group.position.z;
    replace(pin.axle, new THREE.CylinderGeometry(.07, .07, top - back, 32));
    pin.axle.position.z = (top + back) / 2 - pin.group.position.z;
    pin.cap.position.z = top - pin.group.position.z;
  }
  // Seat the terminal knot flush with the inclined return strand. The
  // helix pitch and the strand's direction in rule coordinates are fixed.
  const initial = hyperbolaCordPath(root.userData.stateAtTime(0));
  const inclination = Math.atan2(cordZ1 - cordZ0, initial.planarLength);
  const knot = new THREE.LatheGeometry([
    [0, 0], [cordRadius, 0], [.021, .006], [.025, .015], [.025, .022],
    [.021, .032], [.013, .039], [0, .043],
  ].map(([r, y]) => new THREE.Vector2(r, y)), 24);
  replace(b.threadAnchor, knot.rotateX(Math.PI - inclination));
  b.threadAnchor.position.x = pencilPitch;
  b.threadAnchor.position.z = cordZ1 - ruleZ;
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(.29, .063, .025), b.ruleBody.material);
  bridge.position.set(-.06, -ruleLength - .014, -.0675);
  b.rule.add(bridge);
  b.anchorBridge = [bridge];

  const find = role => b.pencil.children.find(o => o.userData.role === role);
  b.pencilBarrel = find('moving-pencil-barrel');
  replace(b.pencilBarrel, new THREE.CylinderGeometry(pencilRadius, pencilRadius, .54, 48));
  b.pencilBarrel.position.z = .215;
  const cone = find('moving-pencil-conical-tip');
  replace(cone, new THREE.CylinderGeometry(.018, pencilRadius, .07, 48));
  cone.rotation.x = -Math.PI / 2;
  cone.position.z = -.09;
  b.pencilPoint = find('pencil-point-on-hyperbola');
  b.pencilPoint.position.z = -.145;
  find('white-thread-bight-around-pencil').visible = false;
  for (const cord of [b.focusCord, b.ruleCord]) {
    replace(cord, new THREE.CylinderGeometry(cordRadius, cordRadius, 1, sides));
  }
  const addThreadPart = (geometry, role) => {
    const mesh = new THREE.Mesh(geometry, b.focusCord.material);
    mesh.userData.role = role;
    root.add(mesh);
    return mesh;
  };
  b.pinWrap = addThreadPart(wrapGeometry(), 'thread-loop-around-lower-focus');
  b.focusKnot = addThreadPart(new THREE.SphereGeometry(.019, 20, 12), 'fixed-knot-on-focus-pin');
  b.focusKnot.position.copy(initial.knot);
  b.pencilWrap = addThreadPart(wrapGeometry(), 'continuous-finite-cord-wrapped-around-pencil');

  const cameraFitBounds = new THREE.Box3(
    new THREE.Vector3(-2.8, -3.35, -.28), new THREE.Vector3(2.8, 2.3, .80));
  Object.assign(root.userData, {
    hideGround: true, cameraFov: 8, cameraDirection: new THREE.Vector3(0, 0, 1),
    minimumDisplayCycleSeconds: 8, cameraFitBounds,
    sampledMotionBounds: {min: cameraFitBounds.min.toArray(), max: cameraFitBounds.max.toArray()},
    reconstructionNote: 'A fixed-length thread winds on the lower pin as it unwinds from the pencil. The pencil slides along the rule to close both wraps, closely approximating the ideal hyperbola. Tension and friction are omitted.',
  });

  // Brown draws the branches directly on his page. Match that tint on the
  // board while retaining the solid sockets, shadows and edges in depth.
  root.updateMatrixWorld(true);
  const foci = [b.upperFocusPin, b.lowerFocusPin].map(pin => pin.collar.getWorldPosition(new THREE.Vector3()));
  b.drawingBoard = addDrawingBoard(root, {
    min: [-2.62, -2.62], max: [2.62, 2.62], top: -.17,
    holes: foci.map(f => [f.x, f.y, .1705]), holeDepth: .075, color: BOARD_PAGE_TINT,
  });
  b.drawingBoard.material.toneMapped = false;
  root.traverse(o => {
    for (const m of (Array.isArray(o.material) ? o.material : [o.material])) if (m) m.fog = false;
  });
  return state => {
    const p = hyperbolaCordPath(state);
    b.pencil.position.set(p.pencilPoint.x, p.pencilPoint.y, 0);
    b.focusCord.userData.setEndpoints(p.start, p.entry);
    b.ruleCord.userData.setEndpoints(p.exit, p.end);
    updateWrap(b.pinWrap, state.lowerFocus, pinPitch, knotAngle, p.pinSweep, cordZ0, p.start.z);
    updateWrap(b.pencilWrap, p.pencilPoint, pencilPitch, p.angle, p.sweep, p.z1, p.z2);
    root.userData.finiteCord = {...p, cordRadius, pencilRadius,
      lengthResidual: p.visibleLength - p.fixedLength};
    return root.userData.finiteCord;
  };
}

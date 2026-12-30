import * as THREE from 'three';
import { plate, poly, circle, capsule, polygonClipping as clip } from './finite-plate-geometry.js';
import { gutterWater } from './swinging-gutter-water.js';
import { waterVolumeMaterial } from './water-volume.js';
import { stackedFluidGeometry } from './stacked-fluid-volume.js';
import { STREAM_GRAVITY, waterStreamMaterial } from './water-stream.js';
import { PALETTE, markShadows, matte } from './primitives.js';

// Movement 461: Brown's pendulous swinging gutters. The plate draws one rigid
// lattice hung on a central axis: six horizontal pipes, each with a square box
// at its right end and (below all but the top one) a tilted box at its left
// end, and six parallel diagonal pipes, each rising from a left box (or, for
// the lowest, from the water) to the right box two rows up, passing behind
// the horizontal between. The pipes therefore form two interleaved
// serpentines. The first rises from an open pipe end under water through the
// odd rows and pours from the open left end of the top pipe (Brown's jet);
// the second starts at the scoop box on the right of the lowest row, climbs
// the even rows and discharges from the open end of the highest diagonal.
// As at the other crossings, the two runs are separated by a back plate.

const FULL_TURN = Math.PI * 2;
const Z_AXIS = new THREE.Vector3(0, 0, 1);

function addRole(object, role) {
  object.userData.role = role;
  return object;
}

function smootherStep(value) {
  const x = THREE.MathUtils.clamp(value, 0, 1);
  return THREE.MathUtils.clamp(x ** 3 * (10 + x * (-15 + 6 * x)), 0, 1);
}

function smootherStepDerivative(value) {
  const x = THREE.MathUtils.clamp(value, 0, 1);
  return 30 * x ** 2 * (1 - x) ** 2;
}

function smootherStepSecondDerivative(value) {
  const x = THREE.MathUtils.clamp(value, 0, 1);
  return 60 * x * (1 - x) * (1 - 2 * x);
}

// Let each bank of checks lift only once its inlets slope downhill.
// Leave enough time to clear the seats before the leading edge arrives.
const FLAP_RISE = 0.052;
const FLAP_FALL_START = 0.74;
const FLAP_FALL_SPAN = FLAP_RISE;

function flapProfile(u) {
  const x = (u - 0.208) / FLAP_RISE;
  const y = (u - FLAP_FALL_START) / FLAP_FALL_SPAN;
  const a = smootherStep(x);
  const a1 = smootherStepDerivative(x) / FLAP_RISE;
  const a2 = smootherStepSecondDerivative(x) / FLAP_RISE ** 2;
  const b = 1 - smootherStep(y);
  const b1 = -smootherStepDerivative(y) / FLAP_FALL_SPAN;
  const b2 = -smootherStepSecondDerivative(y) / FLAP_FALL_SPAN ** 2;
  const value = a * b;
  return {
    d1: a1 * b + a * b1,
    d2: a2 * b + 2 * a1 * b1 + a * b2,
    value: Math.abs(value) < 1e-15 ? 0 : value,
  };
}

function rotateLocal(local, angle) {
  return local.clone().applyAxisAngle(Z_AXIS, angle);
}

const v2 = (x, y) => new THREE.Vector3(x, y, 0);
const xy = (p) => [p.x, p.y];

// A poured stream: every particle leaving an open end is followed on its own
// parabola, so the stream has a real head when a parcel starts to pour, thins
// as it accelerates, and ends in a tail that falls away after the last water
// has left. Buffers are allocated once and rewritten in place.
const JET_STATIONS = 40;
const JET_SIDES = 16;
function jetGeometry() {
  const geometry = new THREE.BufferGeometry();
  const ring = JET_SIDES + 1;
  // The first ring meets the open pipe. The other end tapers to zero
  // thickness or fades away with the spray, so neither needs an end cap.
  const count = JET_STATIONS * ring;
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 4), 4));
  const index = [];
  for (let i = 0; i < JET_STATIONS - 1; i += 1) {
    for (let j = 0; j < JET_SIDES; j += 1) {
      const a = i * ring + j, b = a + ring;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  geometry.setIndex(index);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 20);
  return geometry;
}

function swingingGutterPump(movement) {
  const root = new THREE.Group();
  const cycleDuration = 9.6;
  const inputAngularSpeed = FULL_TURN / cycleDuration;
  // An asymmetric drive lets each set of gutters tip well past level.
  // Ease into both extremes to give the water time to traverse a run.
  const amplitude = THREE.MathUtils.degToRad(41.5);
  const bias = THREE.MathUtils.degToRad(13.5);
  function swing(angle, speed, acceleration = 0) {
    const s = Math.sin(angle), c = Math.cos(angle);
    const h = s * (1.25 - 0.25 * s * s);
    const dh = (1.25 - 0.75 * s * s) * c;
    const ddh = -1.5 * s * c * c - (1.25 - 0.75 * s * s) * s;
    const slope = amplitude - 2 * bias * h;
    return {
      swingAngle: h * (amplitude - bias * h),
      swingAngularSpeed: slope * dh * speed,
      swingAngularAcceleration: (slope * ddh - 2 * bias * dh * dh) * speed ** 2 + slope * dh * acceleration,
    };
  }
  const gutterPivot = new THREE.Vector3(0, 0.90, 0);

  // Lattice, in the pendulum frame (origin on the axis). Measured on the
  // plate at 58 px per unit about the axis circle at (237, 253): rows 0.9
  // apart, box columns leaning 0.32 left per unit of rise, diagonals parallel
  // at 35.6 degrees from each left box to the right box two rows up.
  const rowLevels = Object.freeze([-2.30, -1.40, -0.50, 0.40, 1.30, 2.20]);
  const stackLean = 0.32;
  const rightBoxX0 = 2.72;
  const diagonal = v2(2.98, 2.13);
  const rightBoxAt = (y) => v2(rightBoxX0 - stackLean * (y - rowLevels[0]), y);
  const rightBoxes = rowLevels.map(rightBoxAt);
  const leftBoxes = rowLevels.slice(0, 5).map((y) => rightBoxAt(y + 1.8).sub(diagonal));
  const elbows = leftBoxes.map((box, k) => v2(box.x, rowLevels[k]));
  const topOutlet = v2(-2.30, rowLevels[5]);
  const freeTop = leftBoxes[4].clone().addScaledVector(diagonal, 0.95);
  const lowerMouth = rightBoxes[1].clone().sub(diagonal);
  const rightBoxHalf = [0.23, 0.25];
  const leftBoxHalf = 0.22;
  const diagonalAngle = Math.atan2(diagonal.y, diagonal.x);
  // The scoop box takes water through a slot in its upper rim,
  // which dips under the pool when the right side swings down.
  const scoopMouth = rightBoxes[0].clone().add(v2(0, rightBoxHalf[1]));

  // Pipe section. Horizontals lie in a front layer, diagonals in a back
  // layer (they pass behind the horizontals, as Brown draws); the boxes span
  // both. Each pipe is cut open along its front wall.
  const boreHalfWidth = 0.065;
  const wallThickness = 0.03;
  const layers = Object.freeze({
    back: Object.freeze({ z0: -0.40, z1: -0.10, plate: [-0.44, -0.40] }),
    front: Object.freeze({ z0: 0.0, z1: 0.30, plate: [-0.04, 0.0] }),
  });

  // The two serpentines as centre-line polylines with each segment's layer.
  const makePath = (points, segmentLayers) => {
    const lengths = points.slice(0, -1).map((p, i) => p.distanceTo(points[i + 1]));
    const stations = [0];
    for (const length of lengths) stations.push(stations.at(-1) + length);
    return { layers: segmentLayers, lengths, points, stations, total: stations.at(-1) };
  };
  const oddPoints = [lowerMouth, rightBoxes[1]];
  const oddLayers = ['back'];
  for (const k of [1, 3]) {
    oddPoints.push(elbows[k], leftBoxes[k], rightBoxes[k + 2]);
    oddLayers.push('front', 'front', 'back');
  }
  oddPoints.push(topOutlet);
  oddLayers.push('front');
  const evenPoints = [scoopMouth, rightBoxes[0]];
  const evenLayers = ['front'];
  for (const k of [0, 2, 4]) {
    evenPoints.push(elbows[k], leftBoxes[k], k < 4 ? rightBoxes[k + 2] : freeTop);
    evenLayers.push('front', 'front', 'back');
  }
  const paths = [makePath(oddPoints, oddLayers), makePath(evenPoints, evenLayers)];

  // Flaps: one per box that a pipe enters, hinged on the upper wall of the
  // entering pipe just short of the box, closing the whole bore against a
  // seat rib on the lower wall and against the layer's back plate, and
  // swinging open toward the box. A right box is entered by a diagonal, a
  // left box by its horizontal just before the elbow.
  const flapThickness = 0.024;
  const flapClearance = 0.003;
  const makeFlap = (path, pathIndex, cornerIndex, inset, boxRole) => {
    const segment = cornerIndex - 1;
    const direction = path.points[cornerIndex].clone().sub(path.points[segment]).normalize();
    let up = v2(-direction.y, direction.x);
    const sense = up.y >= 0 ? 1 : -1;
    up = up.multiplyScalar(sense);
    const seatCentre = path.points[cornerIndex].clone().addScaledVector(direction, -inset);
    return {
      angle: Math.atan2(direction.y, direction.x),
      boxRole,
      direction,
      hinge: seatCentre.clone().addScaledVector(up, boreHalfWidth),
      layer: path.layers[segment],
      openHalf: path.layers[segment] === 'front' ? 0 : 1,
      path: pathIndex,
      seatCentre,
      sense,
      inset,
      station: path.stations[cornerIndex] - inset,
      up,
    };
  };
  // Odd serpentine corners: 1 right1, 2 elbow1, 3 left1, 4 right3, 5 elbow3,
  // 6 left3, 7 right5. Even: 1 right0, 2 elbow0, 3 left0, 4 right2, 5 elbow2,
  // 6 left2, 7 right4, 8 elbow4, 9 left4.
  const diagonalInset = 0.40;
  const horizontalInset = 0.22;
  const flapFrames = [
    makeFlap(paths[0], 0, 1, diagonalInset, 'right-box-1'),
    makeFlap(paths[0], 0, 2, horizontalInset, 'left-box-1'),
    makeFlap(paths[0], 0, 4, diagonalInset, 'right-box-3'),
    makeFlap(paths[0], 0, 5, horizontalInset, 'left-box-3'),
    makeFlap(paths[0], 0, 7, diagonalInset, 'right-box-5'),
    makeFlap(paths[1], 1, 2, horizontalInset, 'left-box-0'),
    makeFlap(paths[1], 1, 4, diagonalInset, 'right-box-2'),
    makeFlap(paths[1], 1, 5, horizontalInset, 'left-box-2'),
    makeFlap(paths[1], 1, 7, diagonalInset, 'right-box-4'),
    makeFlap(paths[1], 1, 8, horizontalInset, 'left-box-4'),
  ];
  const valveCount = flapFrames.length;
  const maximumFlapAngle = THREE.MathUtils.degToRad(78);
  const reservoirSurfaceY = gutterPivot.y - 2.52;
  const bedY = -3.16;
  const water = gutterWater({
    cycleDuration, gutterPivot, reservoirSurfaceY, layers, wallThickness, boreHalfWidth, flapFrames,
    rightBoxes, leftBoxes, rightBoxHalf, leftBoxHalf, diagonalAngle,
    elbows, topOutlet, freeTop, lowerMouth,
  });

  const stateAtInputAngle = (inputAngle, inputSpeed = inputAngularSpeed, inputAcceleration = 0) => {
    const rawCycleAngle = THREE.MathUtils.euclideanModulo(inputAngle, FULL_TURN);
    const cycleAngle = [0, Math.PI / 2, Math.PI, Math.PI * 1.5].find(
      (boundary) => Math.abs(rawCycleAngle - boundary) < 1e-12,
    ) ?? rawCycleAngle;
    const phase = cycleAngle / FULL_TURN;
    const motion = swing(cycleAngle, inputSpeed, inputAcceleration);
    const { swingAngle, swingAngularSpeed } = motion;
    const half = cycleAngle < Math.PI ? 0 : 1;
    const u = (cycleAngle - half * Math.PI) / Math.PI;
    const uRate = inputSpeed / Math.PI;
    const active = flapProfile(u);
    const opening = {
      acceleration: active.d2 * uRate ** 2 + active.d1 * inputAcceleration / Math.PI,
      rate: active.d1 * uRate,
      value: active.value,
    };
    const closed = { acceleration: 0, rate: 0, value: 0 };
    const profiles = flapFrames.map((frame) => (frame.openHalf === half ? opening : closed));
    const valveOpenAmounts = profiles.map((profile) => profile.value);
    const valveOpenRates = profiles.map((profile) => profile.rate);
    const valveOpenAccelerations = profiles.map((profile) => profile.acceleration);
    const flapAngles = valveOpenAmounts.map((amount) => maximumFlapAngle * amount);
    const toWorld = (point) => rotateLocal(point, swingAngle).add(gutterPivot);
    const velocityOf = (point) => {
      const radius = rotateLocal(point, swingAngle);
      return v2(-radius.y, radius.x).multiplyScalar(swingAngularSpeed);
    };
    let activeValveSet = 'all-flaps-seated-at-neutral-crossing';
    if (active.value > 1e-12) {
      activeValveSet = half === 0
        ? 'left-box-flaps-open-left-side-down'
        : 'right-box-flaps-open-right-side-down';
    }
    return {
      activeValveSet,
      flapAngles,
      half,
      inputAcceleration,
      inputAngle: cycleAngle,
      inputSpeed,
      lowerMouth: toWorld(lowerMouth),
      lowerMouthImmersion: reservoirSurfaceY - toWorld(lowerMouth).y,
      outlet: toWorld(topOutlet),
      outletVelocity: velocityOf(topOutlet),
      ...water.at(half, u, swingAngle),
      phase,
      scoopImmersion: reservoirSurfaceY - toWorld(water.scoopLip).y,
      scoopMouth: toWorld(scoopMouth),
      ...motion,
      topFreeEnd: toWorld(freeTop),
      transferFraction: u,
      valveOpenAccelerations,
      valveOpenAmounts,
      valveOpenRates,
    };
  };
  const stateAtTime = (time) => stateAtInputAngle(inputAngularSpeed * time);

  const timberMaterial = matte(PALETTE.brass, { metalness: 0.14, roughness: 0.56 });
  const wallMaterial = timberMaterial.clone();
  wallMaterial.color.multiplyScalar(0.82);
  const frameMaterial = matte(PALETTE.frame, { metalness: 0.18, roughness: 0.66 });
  const darkMaterial = matte(PALETTE.ink, { metalness: 0.18, roughness: 0.52 });
  const flapMaterial = matte(PALETTE.accent, { metalness: 0.10, roughness: 0.58 });
  const pinMaterial = matte(PALETTE.ink, { metalness: 0.3, roughness: 0.45 });

  // The pool, ruled across the whole plate, from its surface to the bed.
  const postZ = -0.66, postXs = [-0.44, 0.14];
  const pool = poly([[-3.9, -1.4], [4.2, -1.4], [4.2, 1], [-3.9, 1]]);
  const sockets = postXs.map(x => poly([[-1, -1], [1, -1], [1, 1], [-1, 1]]
    .map(([dx, dz]) => [x + .054 * dx, postZ + .054 * dz])));
  const reservoir = addRole(new THREE.Mesh(stackedFluidGeometry([
    {region: clip.difference(pool, ...sockets), y0: bedY, y1: reservoirSurfaceY},
  ]), waterVolumeMaterial()),
    'lower-reservoir-entered-by-both-scoops');
  reservoir.renderOrder = 1;
  root.add(reservoir);

  // Fixed axis: Brown dots two upright posts behind the lattice from the axis
  // down into the water; a short cross-head between them carries the axle.
  const support = addRole(new THREE.Group(), 'fixed-posts-carrying-central-pendulum-axis');
  root.add(support);
  const posts = postXs.map((x) => {
    const height = gutterPivot.y + 0.14 - bedY;
    const post = addRole(new THREE.Mesh(new THREE.BoxGeometry(0.1, height, 0.1), frameMaterial), 'fixed-post-dotted-behind-lattice');
    post.position.set(x, bedY + height / 2, postZ);
    support.add(post);
    return post;
  });
  const crossHead = addRole(new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.18, 0.12), frameMaterial), 'fixed-cross-head-carrying-axle');
  crossHead.position.set(-0.15, gutterPivot.y, postZ);
  support.add(crossHead);
  const pivotAxle = addRole(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.10, 40), darkMaterial),
    'fixed-central-pendulum-pivot-axle');
  pivotAxle.rotation.x = Math.PI / 2;
  pivotAxle.position.set(gutterPivot.x, gutterPivot.y, -0.55);
  root.add(pivotAxle);

  const swingingGutter = addRole(new THREE.Group(), 'one-rigid-lattice-of-two-interleaved-swinging-gutters');
  swingingGutter.position.copy(gutterPivot);
  root.add(swingingGutter);

  // The X of braces behind the pipes, bored on the axle.
  const braceShape = clip.difference(
    clip.union(
      capsule([-0.64, 0.88], [0.79, -1.03], 0.045, 16),
      capsule([0.64, 0.88], [-0.79, -1.03], 0.045, 16),
      poly(circle([0, 0], 0.13, 64)),
    ),
    poly(circle([0, 0], 0.073, 64)),
  );
  const braces = addRole(new THREE.Mesh(plate(braceShape, -0.52, -0.44), frameMaterial), 'crossed-lattice-braces-hung-on-the-axle');
  swingingGutter.add(braces);

  // Pipe and box walls (2D profiles extruded through each layer).
  const bands = (layer, radius) => {
    const shapes = [];
    for (const path of paths) {
      path.lengths.forEach((_, i) => {
        if (path.layers[i] === layer) shapes.push(capsule(xy(path.points[i]), xy(path.points[i + 1]), radius, 12));
      });
    }
    return clip.union(...shapes);
  };
  const rotatedSquare = (centre, half, angle) => poly([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [
    centre.x + half * (a * Math.cos(angle) - b * Math.sin(angle)),
    centre.y + half * (a * Math.sin(angle) + b * Math.cos(angle)),
  ]));
  const rectangleAt = (centre, hx, hy) => poly([[centre.x - hx, centre.y - hy], [centre.x + hx, centre.y - hy], [centre.x + hx, centre.y + hy], [centre.x - hx, centre.y + hy]]);
  const boxOutlines = clip.union(
    ...rightBoxes.map((c) => rectangleAt(c, rightBoxHalf[0], rightBoxHalf[1])),
    ...leftBoxes.map((c) => rotatedSquare(c, leftBoxHalf, diagonalAngle)),
  );
  const boxInteriors = clip.union(
    ...rightBoxes.map((c) => rectangleAt(c, rightBoxHalf[0] - wallThickness, rightBoxHalf[1] - wallThickness)),
    ...leftBoxes.map((c) => rotatedSquare(c, leftBoxHalf - wallThickness, diagonalAngle)),
  );
  // Open ends: cut square past the lower mouth, the top outlet, the free
  // top and the scoop slot in the outer wall of the right scoop box.
  const endCutter = (point, direction) => {
    const d = direction.clone().normalize(), n = v2(-d.y, d.x);
    const at = (a, b) => [point.x + d.x * a + n.x * b, point.y + d.y * a + n.y * b];
    return poly([at(0, -0.3), at(0.4, -0.3), at(0.4, 0.3), at(0, 0.3)]);
  };
  const openEnds = [
    endCutter(lowerMouth, lowerMouth.clone().sub(rightBoxes[1])),
    endCutter(topOutlet, v2(-1, 0)),
    endCutter(freeTop, diagonal),
    endCutter(scoopMouth, v2(0, 1)),
  ];
  // Continue the top opening around the outside corner down to the
  // retaining lip. Water above this sill runs back as the box emerges.
  const scoopOpening = poly([
    [scoopMouth.x - boreHalfWidth, water.scoopLip.y], [scoopMouth.x + 0.3, water.scoopLip.y],
    [scoopMouth.x + 0.3, scoopMouth.y + 0.04], [scoopMouth.x - boreHalfWidth, scoopMouth.y + 0.04],
  ]);
  const knuckles = { back: [], front: [] }, pockets = { back: [], front: [] }, ribs = { back: [], front: [] };
  for (const frame of flapFrames) {
    knuckles[frame.layer].push(poly(circle(xy(frame.hinge), 0.05, 40)));
    pockets[frame.layer].push(poly(circle(xy(frame.hinge), 0.031, 40)));
    const at = (along, across) => {
      const p = frame.seatCentre.clone().addScaledVector(frame.direction, along).addScaledVector(frame.up, across);
      return [p.x, p.y];
    };
    // Relief for the back edge of the lifted blade beyond the round boss.
    pockets[frame.layer].push(poly([at(0, 0.058), at(0.067, 0.058),
      at(0.067, boreHalfWidth), at(0, boreHalfWidth + 0.016)]));
    const x0 = -flapThickness / 2 - 0.03, x1 = -flapThickness / 2 - 0.0008;
    const y0 = -boreHalfWidth - wallThickness / 2, y1 = -boreHalfWidth + 0.022;
    ribs[frame.layer].push(poly([at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1)]));
  }
  const conduit = {};
  const mouths = {};
  for (const layer of ['front', 'back']) {
    const outline = clip.union(bands(layer, boreHalfWidth + wallThickness), ...knuckles[layer]);
    const inside = bands(layer, boreHalfWidth);
    mouths[layer] = inside;
    const walls = clip.difference(
      clip.union(clip.difference(outline, inside, boxOutlines, ...openEnds), ...ribs[layer]),
      ...pockets[layer],
    );
    const { z0, z1, plate: [p0, p1] } = layers[layer];
    conduit[`${layer}Walls`] = addRole(new THREE.Mesh(plate(walls, z0, z1), wallMaterial), `finite-${layer}-layer-pipe-walls-with-flap-seats`);
    const backShape = layer === 'front'
      ? clip.difference(outline, boxOutlines, ...openEnds)
      : clip.union(clip.difference(outline, ...openEnds), boxOutlines);
    conduit[`${layer}Back`] = addRole(new THREE.Mesh(plate(backShape, p0, p1), timberMaterial), `finite-${layer}-layer-pipe-back-plate`);
  }
  const boxRing = clip.difference(boxOutlines, boxInteriors);
  conduit.boxBackWalls = addRole(new THREE.Mesh(
    plate(clip.difference(boxRing, mouths.back, scoopOpening), layers.back.z0, layers.back.z1), wallMaterial),
  'box-walls-ported-for-diagonals');
  conduit.boxMiddleWalls = addRole(new THREE.Mesh(
    plate(clip.difference(boxRing, scoopOpening), layers.back.z1, layers.front.z0), wallMaterial),
  'box-walls-between-pipe-layers');
  conduit.boxFrontWalls = addRole(new THREE.Mesh(
    plate(clip.difference(boxRing, mouths.front, scoopOpening), layers.front.z0, layers.front.z1), wallMaterial),
  'box-walls-ported-for-horizontals');
  for (const mesh of Object.values(conduit)) swingingGutter.add(mesh);

  const flaps = [];
  const flapBossRadius = 0.026;
  const flapBoreRadius = 0.014;
  const flapReach = 2 * boreHalfWidth - flapClearance;
  flapFrames.forEach((frame, index) => {
    const mount = new THREE.Group();
    mount.position.copy(frame.hinge);
    mount.rotation.z = frame.angle;
    swingingGutter.add(mount);
    const s = frame.sense;
    const halfT = flapThickness / 2;
    const face = clip.difference(
      clip.union(
        poly([[-halfT, 0], [halfT, 0], [halfT, -s * flapReach], [-halfT, -s * flapReach]]),
        poly(circle([0, 0], flapBossRadius, 40)),
      ),
      poly(circle([0, 0], flapBoreRadius, 40)),
    );
    const { z0, z1 } = layers[frame.layer];
    const flap = addRole(new THREE.Mesh(plate(face, z0 + 0.002, z1 - 0.002), flapMaterial),
      `one-way-flap-valve-${index + 1}-at-${frame.boxRole}`);
    mount.add(flap);
    const pin = addRole(new THREE.Mesh(
      new THREE.CylinderGeometry(flapBoreRadius - 0.002, flapBoreRadius - 0.002, z1 - z0 - 0.002, 24), pinMaterial),
    'fixed-elbow-flap-hinge');
    pin.rotation.x = Math.PI / 2;
    pin.position.z = (z0 + z1 - 0.002) / 2;
    mount.add(pin);
    flaps.push({ flap, mount, pin, sense: s });
  });

  const { boxWater, channelWater, outlets } = water;
  swingingGutter.add(...boxWater, ...channelWater);

  // Launch each section in the moving frame, then let it fall freely.
  const gravity = v2(0, -3 * STREAM_GRAVITY);
  const jetMaterial = waterStreamMaterial({ opacity: 0.55 });
  const dischargeJets = outlets.map((_, index) => {
    const jet = addRole(new THREE.Mesh(jetGeometry(), jetMaterial), `poured-stream-from-serpentine-${index + 1}`);
    jet.renderOrder = 2;
    jet.frustumCulled = false;
    jet.userData.waterStream = true;
    root.add(jet);
    return jet;
  });
  const emissionState = { origin: new THREE.Vector3(), outflow: 0, velocity: new THREE.Vector3() };
  const emission = (pathIndex, tau, target) => {
    const outlet = outlets[pathIndex];
    const { swingAngle: theta, swingAngularSpeed: omega } = swing(inputAngularSpeed * tau, inputAngularSpeed);
    const radius = rotateLocal(outlet.point, theta);
    const fraction = outlet.fractionAt(tau);
    target.origin.copy(radius).add(gutterPivot)
      .addScaledVector(rotateLocal(outlet.up, theta), outlet.floor + 0.5 * outlet.height * fraction);
    target.origin.z = outlet.zCentre;
    target.velocity.set(-radius.y * omega, radius.x * omega, 0)
      .addScaledVector(rotateLocal(outlet.direction, theta), outlet.speed);
    target.outflow = outlet.speed;
    target.fill = fraction;
    return target;
  };
  const particleAt = (pathIndex, tau, now, target) => {
    emission(pathIndex, tau, emissionState);
    const age = THREE.MathUtils.euclideanModulo(now - tau, cycleDuration);
    target.copy(emissionState.origin).addScaledVector(emissionState.velocity, age)
      .addScaledVector(gravity, 0.5 * age * age);
    return age;
  };
  const probe = new THREE.Vector3();
  const alive = (pathIndex, tau, now) => {
    const age = particleAt(pathIndex, tau, now, probe);
    return probe.y > reservoirSurfaceY && age < outlets[pathIndex].sprayLife;
  };
  const jetPoints = Array.from({ length: JET_STATIONS }, () => new THREE.Vector3());
  const jetTaus = new Float64Array(JET_STATIONS);
  const jetTangent = new THREE.Vector3(), jetAcross = new THREE.Vector3(), jetNormal = new THREE.Vector3();
  const jetColor = new THREE.Color(PALETTE.fluid);
  const writeJet = (pathIndex, time) => {
    const jet = dischargeJets[pathIndex];
    const now = THREE.MathUtils.euclideanModulo(time, cycleDuration);
    const [start, end] = outlets[pathIndex].window;
    const upper = now >= start && now <= end ? now : end;
    if (!(upper > start) || !alive(pathIndex, upper, now)) { jet.visible = false; return; }
    let lower = start;
    if (!alive(pathIndex, lower, now)) {
      let dead = lower, live = upper;
      for (let i = 0; i < 40; i += 1) {
        const mid = (dead + live) / 2;
        if (alive(pathIndex, mid, now)) live = mid; else dead = mid;
      }
      lower = live;
    }
    if (upper - lower < 1e-4) { jet.visible = false; return; }
    jet.visible = true;
    for (let i = 0; i < JET_STATIONS; i += 1) {
      const tau = upper - (upper - lower) * i / (JET_STATIONS - 1);
      jetTaus[i] = tau;
      particleAt(pathIndex, tau, now, jetPoints[i]);
    }
    const g = jet.geometry;
    const P = g.attributes.position.array, Nn = g.attributes.normal.array;
    const UV = g.attributes.uv.array, C = g.attributes.color.array;
    const ring = JET_SIDES + 1;
    const halfDepth = outlets[pathIndex].depth / 2;
    const halfWidth = outlets[pathIndex].height / 2;
    const life = outlets[pathIndex].sprayLife;
    const writeRing = (i, base) => {
      const p = jetPoints[i];
      const j0 = Math.max(0, i - 1), j1 = Math.min(JET_STATIONS - 1, i + 1);
      jetTangent.subVectors(jetPoints[j0], jetPoints[j1]);
      const separation = jetTangent.length() / Math.max(1e-9, Math.abs(jetTaus[j0] - jetTaus[j1]));
      if (jetTangent.lengthSq() < 1e-14) jetTangent.copy(outlets[pathIndex].direction);
      jetTangent.normalize();
      // At the lip the material normal follows the mouth, independently
      // of the changing thickness of the tapered end of a charge.
      const age = THREE.MathUtils.euclideanModulo(now - jetTaus[i], cycleDuration);
      if (age < 0.055) {
        const theta = swing(inputAngularSpeed * now, inputAngularSpeed).swingAngle;
        jetNormal.copy(outlets[pathIndex].direction).applyAxisAngle(Z_AXIS, theta).negate();
        jetTangent.lerp(jetNormal, 1 - THREE.MathUtils.smoothstep(age, 0, 0.055)).normalize();
      }
      emission(pathIndex, jetTaus[i], emissionState);
      // Continuity: the section carries its instant's outflow (bore area x
      // parcel speed) spread over the rate at which successive water
      // separates along the stream; the thinning stream flattens across the
      // plane and opens as it breaks up.
      const factor = i === 0 && upper === now ? 1 : THREE.MathUtils.clamp(Math.max(0, emissionState.outflow) / Math.max(1e-6, separation), 0, 1.05);
      const open = 1 + 1.2 * THREE.MathUtils.smoothstep(age, 0.05, Math.min(life, 0.5));
      jetAcross.set(0, 0, 1).addScaledVector(jetTangent, -jetTangent.z).normalize();
      jetNormal.crossVectors(jetTangent, jetAcross).normalize();
      const a = halfDepth * factor ** 0.7 / open;
      const b = halfWidth * factor ** 0.3 * open * emissionState.fill;
      const fade = THREE.MathUtils.smoothstep(p.y - reservoirSurfaceY, 0, 0.2)
        * (1 - THREE.MathUtils.smoothstep(age, 0.5 * life, life));
      for (let j = 0; j <= JET_SIDES; j += 1) {
        const angle = (j / JET_SIDES) * FULL_TURN;
        const x = Math.cos(angle), y = Math.sin(angle);
        // A rectangular lip, rounding off as the sheet falls.
        const scale = THREE.MathUtils.lerp(1 / Math.max(Math.abs(x), Math.abs(y)), 1,
          THREE.MathUtils.smoothstep(age, 0, 0.16));
        const c = x * scale, s = y * scale;
        const k = base + j;
        P[k * 3] = p.x + jetAcross.x * a * c + jetNormal.x * b * s;
        P[k * 3 + 1] = p.y + jetAcross.y * a * c + jetNormal.y * b * s;
        P[k * 3 + 2] = p.z + jetAcross.z * a * c + jetNormal.z * b * s;
        const nx = jetAcross.x * c * b + jetNormal.x * s * a;
        const ny = jetAcross.y * c * b + jetNormal.y * s * a;
        const nz = jetAcross.z * c * b + jetNormal.z * s * a;
        const l = Math.hypot(nx, ny, nz) || 1;
        Nn[k * 3] = nx / l; Nn[k * 3 + 1] = ny / l; Nn[k * 3 + 2] = nz / l;
        UV[k * 2] = (j / JET_SIDES) * 2;
        UV[k * 2 + 1] = jetTaus[i] * 3;
        C[k * 4] = jetColor.r; C[k * 4 + 1] = jetColor.g; C[k * 4 + 2] = jetColor.b; C[k * 4 + 3] = fade;
      }
    };
    for (let i = 0; i < JET_STATIONS; i += 1) writeRing(i, i * ring);
    for (const name of ['position', 'normal', 'uv', 'color']) g.attributes[name].needsUpdate = true;
  };

  const update = (time) => {
    const state = stateAtTime(time);
    swingingGutter.rotation.z = state.swingAngle;
    water.write(state);
    for (let index = 0; index < flaps.length; index += 1) {
      flaps[index].flap.rotation.z = flaps[index].sense * state.flapAngles[index];
    }
    writeJet(0, time);
    writeJet(1, time);
  };

  const sourceState = stateAtInputAngle(0);
  const geometry = {
    boreHalfWidth,
    boxes: water.boxes,
    channels: water.channels,
    charge: water.charge,
    cycleDuration,
    diagonal,
    dischargeWindows: outlets.map((outlet) => outlet.window),
    flapClearance,
    flapFrames,
    flapThickness,
    freeTop,
    gutterPivot,
    inputAngularSpeed,
    layers,
    leftBoxes,
    lowerMouth,
    maximumFlapAngle,
    paths,
    reservoirSurfaceY,
    rightBoxes,
    rowLevels,
    scoopMouth,
    scoopLip: water.scoopLip,
    stackLean,
    swingRange: [-amplitude - bias, amplitude - bias],
    topOutlet,
    valveCount,
  };
  root.userData = {
    archetype: 'rigid-serpentine-swinging-gutter-with-bottom-scoop-top-outlet-and-one-way-flap-boxes',
    blocks: {
      braces,
      conduit,
      crossHead,
      dischargeJets,
      flaps,
      pivotAxle,
      posts,
      reservoir,
      support,
      swingingGutter,
      boxWater,
      channelWater,
    },
    degreesOfFreedom: {
      branchMotionIndependent: false,
      flapOpeningIndependent: false,
      independentPrescribedInputs: 1,
      operatingDegreesOfFreedom: 1,
      swingingAssemblyIsRigid: true,
    },
    dynamics: {
      fullFluidMomentumFreeSurfaceLossesValveImpactLeakagePendulumDriveTorqueAndStructuralFlexureModeled: false,
      flowModel:
        'Gravity-level box loads and a prescribed finite volume in each downhill run. The two intakes recharge under water. Valve forces, sloshing, losses and pressure are not solved.',
      swingModel:
        'The frame tips 28 degrees to the left and 55 degrees to the right. The matching checks open after the run tips downhill and reseat before it rises.',
    },
    fidelity: 'authored',
    geometry,
    mechanism:
      'Two interleaved gutters on one driven frame. Six front runs carry water to the left and six rear diagonals carry it to the right. The eleven boxes retain water between strokes. The highest front and rear runs pour separately.',
    motion: {
      cycleDuration,
      inputAngularSpeed,
      motionType: 'asymmetric-rigid-pendulum-with-alternating-one-way-valve-transfer',
    },
    sourceAnimation: {
      available: false,
      officialCanvasModelPresent: false,
      officialPageMarksAnimationUnavailable: true,
      sourcePrescribedAbsoluteTiming: false,
      sourcePrescribedNormalizedTiming: false,
    },
    sourcePose: {
      activeValveSet: sourceState.activeValveSet,
      outlet: sourceState.outlet.clone(),
      swingAngle: sourceState.swingAngle,
    },
    sourceReference: {
      brownPlate461: {
        approximateAxisCirclePixels: [237, 253],
        approximateFreeTopPixels: [273, 70],
        approximateLowerMouthPixels: [202, 455],
        approximateTopOutletPixels: [103, 123],
        diagonalBranchCount: 6,
        horizontalBranchCount: 6,
        imageHeight: 525,
        imageWidth: 525,
        leftBoxCount: 5,
        measurementUncertaintyPixels: 6,
        pixelsPerUnit: 58.1,
        rightBoxCount: 6,
      },
      constructionEvidence: {
        explicitInBrownDescription: [
          'pendulums or swinging gutters raise water by pendulous motion',
          'the bottom terminations are scoops',
          'the top terminations are open pipes',
          'intermediate angles are boxes containing a flap valve',
          'each intermediate box joins two pipe branches',
        ],
        engravingEvidence:
          'Brown shows six horizontal pipes with square boxes at their right ends and tilted boxes below their left ends, six parallel diagonal pipes each rising from a left box (the lowest from under water) behind the next horizontal to the right box two rows up, a free open top on the highest diagonal, the jet from the open left end of the top pipe, a small axis circle with crossed braces, and two dotted posts below the axis into the water.',
        reconstructionDisclosure:
          'Brown gives no dimensions, valve hinge orientation, swing amplitude, period, fluid volume, head, pressure or drive. The two-serpentine routing follows the drawn pipe joins; pipe layers, bore, box sizes, flap seats, charges, complementary outlet strokes, colours and the 9.6-second cycle are independently engineered.',
      },
      officialPage: movement.sourceUrl,
      plate: 'Brown 1868, Movement 461',
    },
    stateAtInputAngle,
    stateAtTime,
    transmission: {
      flowPath:
        'The lower diagonal feeds the odd rows. The bottom right scoop feeds the even rows. Water leaves each open end with the velocity of the mouth plus the velocity along the pipe.',
      rigidBody:
        'Every lattice point is transformed by the same Rz(theta) about the central axis, preserving all pipe lengths and box angles exactly.',
      valveRectification:
        'Left inlets open on the left-down stroke. Right inlets open when the diagonals tip below horizontal. Each flap opens toward its box.',
    },
    update,
  };
  root.userData.hideGround = true;
  root.userData.minimumDisplayCycleSeconds = cycleDuration;
  root.traverse((object) => {
    for (const material of [].concat(object.material ?? [])) material.fog = false;
  });
  // Framed on Brown's plate: the spray at the left, the free top, the posts
  // and the pool edge to edge.
  root.userData.cameraFitBounds = new THREE.Box3(new THREE.Vector3(-4.25, bedY, -1.4), new THREE.Vector3(4.2, 4.65, 1.0));
  root.userData.cameraDistanceScale = 1.02;
  root.userData.cameraDirection = new THREE.Vector3(2.1, 1.8, 14);
  root.userData.cameraFov = 10;
  root.userData.groundFloorY = bedY;
  root.userData.solidReview = {
    status: 'qualified-geometry',
    residual: 'Finite two-layer pipes and boxes with seated flaps on hinge pockets; swing, flap opening and water transport remain prescribed. Valve forces and hydraulic pressure are unvalidated.',
  };
  markShadows(root);
  for (const mesh of [reservoir, ...boxWater, ...channelWater, ...dischargeJets]) { mesh.castShadow = false; mesh.receiveShadow = false; }
  update(0);
  return { cameraDirection: root.userData.cameraDirection, root, update };
}

export function createAuthoredSwingingGutterPumpMovement(movement) {
  if (movement.id !== 461) return null;
  return swingingGutterPump(movement);
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GRAHAM_303_ANCHOR } from '../src/simulation/baked/graham-303-anchor.js';
import { createMovementModel } from '../src/simulation/registry.js';
import { densePoints } from './helpers/dense-points.mjs';
import { solidSurface } from './helpers/solid-surface.mjs';

const catalog = JSON.parse(await readFile(new URL('../src/data/movements.json', import.meta.url), 'utf8'));
const create = () => createMovementModel(catalog.movements[302]);

function closedMeshes(group) {
  const meshes = [];
  group.traverse((object) => {
    if (!object.isMesh || object.geometry.type === 'TubeGeometry') return;
    for (let node = object; node; node = node.parent) if (!node.visible) return;
    meshes.push({ mesh: object, points: densePoints(object.geometry, 0.03), field: solidSurface(object.geometry) });
  });
  return meshes;
}
function deepest(source, target) {
  const relative = target.mesh.matrixWorld.clone().invert().multiply(source.mesh.matrixWorld), q = new THREE.Vector3();
  let depth = 0;
  for (const p of source.points) {
    q.copy(p).applyMatrix4(relative);
    if (target.field.box.containsPoint(q) && target.field.inside(q)) depth = Math.max(depth, target.field.distance(q));
  }
  return depth;
}

test('303 baked anchor matches the production escapement geometry', () => {
  const g = create().root.userData.geometry;
  for (const [key, value] of Object.entries(GRAHAM_303_ANCHOR.geometryFingerprint)) {
    if (key === 'anchorPivot') assert.deepEqual(value, [g.anchorPivot.x, g.anchorPivot.y]);
    else assert.equal(value, g[key], `${key}: regenerate with scripts/generate-graham-303-anchor.mjs`);
  }
});

test('303 the same arbor fits through the anchor and pendulum eyes', () => {
  const { anchorPlate, anchorArbor, pendulumRod } = create().root.userData.blocks;
  const radius = anchorArbor.geometry.parameters.radiusTop;
  for (const mesh of [anchorPlate, pendulumRod]) {
    const field = solidSurface(mesh.geometry);
    const z = (field.box.min.z + field.box.max.z) / 2;
    for (let i = 0; i < 64; i++) {
      const angle = Math.PI * i / 32;
      const radial = (r) => new THREE.Vector3(r * Math.cos(angle), r * Math.sin(angle), z);
      assert.equal(field.inside(radial(radius)), false, 'arbor clears the bore');
      assert.equal(field.inside(radial(radius + 0.003)), true, 'bore fits the arbor');
    }
  }
});

test('303 wheel clears the anchor and pendulum through the cycle', () => {
  const model = create(), b = model.root.userData.blocks;
  const groups = [closedMeshes(b.wheelRotor), closedMeshes(b.anchor), closedMeshes(b.fixedFrame)];
  let worst = { depth: 0 };
  for (let i = 0; i <= 96; i += 1) {
    const time = 4 * i / 96;
    model.update(time); model.root.updateMatrixWorld(true);
    for (let x = 0; x < 3; x += 1) for (let y = x + 1; y < 3; y += 1) for (const a of groups[x]) for (const c of groups[y]) {
      const depth = Math.max(deepest(a, c), deepest(c, a));
      if (depth > worst.depth) worst = { depth, time, pair: `${a.mesh.userData.role} x ${c.mesh.userData.role}` };
    }
  }
  assert.equal(worst.depth, 0, `${worst.pair} penetrates ${worst.depth} at ${worst.time}`);
});

test('303 active tooth tip stays just outside its lock or impulse face', () => {
  const model = create(), d = model.root.userData, b = d.blocks;
  const plate = solidSurface(b.anchorPlate.geometry);
  const gaps = { lock: [Infinity, 0], impulse: [Infinity, 0] };
  const tipIn = (state, extraAngle = 0) => {
    b.anchor.rotation.z = state.anchorAngle + extraAngle; b.anchor.updateMatrixWorld(true);
    const p = new THREE.Vector3(state.activeToothPoint.x, state.activeToothPoint.y, 0.1)
      .applyMatrix4(b.anchorPlate.matrixWorld.clone().invert());
    return { inside: plate.inside(p), distance: plate.distance(p) };
  };
  for (let i = 0; i <= 2000; i += 1) {
    const time = 4 * i / 2000, state = d.stateAtTime(time);
    model.update(time); model.root.updateMatrixWorld(true);
    if (!state.contactActive) continue;
    const { inside, distance } = tipIn(state);
    assert.equal(inside, false, `tip inside face at ${time}`);
    const range = gaps[state.lockActive ? 'lock' : 'impulse'];
    range[0] = Math.min(range[0], distance); range[1] = Math.max(range[1], distance);
  }
  for (const [mode, [min, max]] of Object.entries(gaps)) {
    assert.ok(min > 0.001 && max < 0.002, `${mode} working gap ${min}..${max}`);
  }
  // Negative control: the concentric dead faces ignore anchor rotation, but
  // advancing a locked wheel two degrees clockwise must drive its tip into the
  // face, so the measured gap is working proximity rather than a loose cut.
  for (const key of ['leftMaximumLock', 'rightMaximumLock']) {
    const lock = d.stateAtTime(d.canonicalTimes[key]);
    model.update(d.canonicalTimes[key]); model.root.updateMatrixWorld(true);
    const advanced = { ...lock, activeToothPoint: lock.activeToothPoint.clone()
      .rotateAround(new THREE.Vector2(), d.geometry.direction * THREE.MathUtils.degToRad(2)) };
    assert.equal(tipIn(lock).inside, false);
    assert.equal(tipIn(advanced).inside, true, `${key}: advanced tip enters the lock face`);
  }
});

test('303 both impulse flats guide the tooth through centre and drive the returning pendulum', () => {
  const { geometry, palletProfiles, stateAtTime } = create().root.userData;
  const perimeter = GRAHAM_303_ANCHOR.outer.map(([x, y]) => new THREE.Vector2(x, y));
  const closest = (target) => perimeter.reduce((a, b) => a.distanceTo(target) < b.distanceTo(target) ? a : b);
  const flats = {};
  for (const { side, impulsePoints } of Object.values(palletProfiles)) {
    const start = closest(impulsePoints[0]), end = closest(impulsePoints.at(-1));
    const tangent = end.clone().sub(start).normalize();
    flats[side] = { start, normal: new THREE.Vector2(-tangent.y, tangent.x) };
  }
  const crossings = new Set();
  for (let i = 0; i < 2000; i++) {
    const s = stateAtTime(geometry.pendulumPeriod * i / 2000);
    if (s.contactMode !== 'impulse') continue;
    const { start, normal } = flats[s.activeSide];
    const arm = s.activeToothPoint.clone().sub(geometry.anchorPivot);
    const local = arm.clone().rotateAround(new THREE.Vector2(), -s.anchorAngle);
    const gap = Math.abs(local.sub(start).dot(normal));
    assert.ok(Math.abs(gap - 0.0016) < 2e-7, 'tip follows the actual flat');
    const force = normal.clone().rotateAround(new THREE.Vector2(), s.anchorAngle);
    if (s.activeToothPoint.cross(force) < 0) force.negate();
    // Reaction opposes the driven wheel. Its opposite must aid the pendulum.
    assert.ok(s.activeToothPoint.cross(force) > 0.5);
    assert.ok(-arm.cross(force) * s.anchorAngularSpeed > 0);
    if (Math.abs(s.anchorAngle) < 1e-8) crossings.add(s.activeSide);
  }
  assert.equal(crossings.size, 2);
});

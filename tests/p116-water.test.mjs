import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {createAuthoredTippingWaterMeterMovement as meter} from '../src/simulation/authored-tipping-water-meters.js';
import {createAuthoredSelfActingWeirMovement as weir} from '../src/simulation/authored-self-acting-weirs.js';
import {createAuthoredHeronsFountainMovement as fountain} from '../src/simulation/authored-herons-fountains.js';
import {createAuthoredHydraulicRamMovement as ram} from '../src/simulation/authored-hydraulic-rams.js';
import {applyWaterAppearance} from '../src/simulation/water-appearance.js';
import {disposeObject3D} from '../src/simulation/dispose-model.js';
import {solidSurface} from './helpers/solid-surface.mjs';

function signedVolume(geometry) {
  const p = geometry.attributes.position;
  const a = new THREE.Vector3(), b = a.clone(), c = a.clone();
  let volume = 0;
  for (let i = 0; i < geometry.drawRange.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    volume += a.dot(b.cross(c)) / 6;
  }
  return volume;
}

test('440 has equal measures at both stops and only pours from wet lips', () => {
  const model = meter({id: 440});
  const {geometry: g, blocks: b, stateAtTime} = model.root.userData;
  const {fallingWater, leftWater, leftSpill, rightWater, rightSpill} = b;
  const counts = [0, 0];
  const geometry = fallingWater.geometry;
  const volume = g.maximumWaterDepth ** 2 / Math.sin(2 * g.maximumTiltAngle) * (g.troughWidth - .26);
  const v = new THREE.Vector3(), inverse = new THREE.Matrix4();
  for (let i = 0; i <= 400; i++) {
    const t = g.cycleDuration * i / 400;
    model.update(t);
    model.root.updateMatrixWorld(true);
    const state = stateAtTime(t);
    assert.equal(fallingWater.geometry, geometry);
    inverse.copy(b.trough.matrixWorld).invert();
    for (const q of fallingWater.path.points) {
      v.copy(q).applyMatrix4(inverse);
      assert.ok(v.y >= g.floorTopLocalY && (v.y >= g.dividerTopLocal.y || Math.abs(v.x) >= .06));
    }
    for (const [water, spill, fill, side] of [
      [leftWater, leftSpill, state.leftFill, -1], [rightWater, rightSpill, state.rightFill, 1],
    ]) {
      assert.ok(Math.abs(signedVolume(water.geometry) - volume * fill) < 1e-6);
      if (!spill.visible) continue;
      counts[side < 0 ? 0 : 1]++;
      const mouth = spill.path.points[0];
      const levels = water.geometry.attributes.position;
      let top = -Infinity;
      for (let j = 0; j < water.geometry.drawRange.count; j++) top = Math.max(top, levels.getY(j));
      assert.ok(mouth.y <= g.pivot.y + top + 1e-6);
      v.copy(mouth).applyMatrix4(inverse);
      assert.ok(Math.abs(v.x * side - g.troughHalfLength) < .005);
    }
  }
  assert.ok(counts[0] > 10 && counts[0] === counts[1]);
  disposeObject3D(model.root);
});

test('463 follows the sill head and the splash tracks the falling sheet without rebuilding meshes', () => {
  const model = weir({id: 463});
  const {geometry: g, blocks: b, stateAtTime} = model.root.userData;
  const {notchFlow, upstreamWater} = b;
  const splash = model.root.getObjectByProperty('isInstancedMesh', true);
  const buffer = notchFlow.geometry.attributes.position;
  applyWaterAppearance(model, 463, g.cycleDuration);
  const shader = {vertexShader: '', fragmentShader: '', uniforms: {}};
  upstreamWater.material.onBeforeCompile(shader);
  for (let i = 0; i <= 128; i++) {
    const t = i / 128 * g.cycleDuration;
    model.update(t);
    const state = stateAtTime(t);
    assert.equal(shader.uniforms.waterLevel.value.x, state.waterLevel);
    assert.equal(buffer, notchFlow.geometry.attributes.position);
    const {points, times, speeds} = notchFlow.path;
    for (let j = 1; j < times.length; j++) {
      assert.ok(times[j] > times[j-1]);
      assert.ok(speeds[j] >= speeds[j-1] - 1e-8);
    }
    const impact = points.findIndex(p => p.y <= g.downstreamWaterLevel);
    assert.ok(impact > 0 && points.at(-1).x < 3.4);
    assert.ok(points[impact - 1].x <= splash.origin.x && splash.origin.x <= points[impact].x);
    assert.equal(splash.origin.y, g.downstreamWaterLevel);
  }
  assert.equal(shader.uniforms.waterPhase.value, 0);
  disposeObject3D(model.root);
});

for (const [id, create] of [[444, ram], [464, fountain]]) {
  test(`${id} jets start inside the bore and spray follows the return arc and loops`, () => {
    const model = create({id});
    const {geometry: g, blocks: b} = model.root.userData;
    const jets = id === 464 ? b.jets : b.fountainTop.children.filter(o => o.userData.waterStream);
    const spray = model.root.getObjectByProperty('isInstancedMesh', true);
    const initial = spray.instanceMatrix.array.slice();
    const v = new THREE.Vector3(), transform = new THREE.Matrix4();
    const nozzle = id === 464 ? new THREE.Vector3(0, g.pipe.tip, 0) : b.riserWater.path.points.at(-1);
    for (const jet of jets) {
      for (let i = 0; i <= jet.options.radialSegments; i++) {
        v.fromBufferAttribute(jet.geometry.attributes.position, i);
        assert.ok(Math.hypot(v.x - nozzle.x, v.z) < (id === 464 ? g.pipe.tipBore : .125));
      }
      assert.equal(jet.path.points[0].y, nozzle.y);
    }
    for (let i = 0; i <= 64; i++) {
      model.update(g.cycleDuration * i / 64);
      if (i === 1) assert.notDeepEqual(spray.instanceMatrix.array, initial);
      for (let j = 0; j < spray.count; j++) {
        spray.getMatrixAt(j, transform);
        v.setFromMatrixPosition(transform);
        assert.ok(v.y >= jets[0].trajectory.points.at(-1).y - 1e-5);
        if (id === 464) {
          assert.ok(v.z < 0 && v.z > -g.depth / 2 + g.cover && Math.abs(v.x) < g.trough.innerHalf);
          if (v.y <= g.pipe.shoulder) assert.ok(Math.hypot(v.x, v.z) > g.pipe.outer);
        }
      }
    }
    assert.deepEqual(spray.instanceMatrix.array, initial);
    disposeObject3D(model.root);
  });
}

test('444 keeps the tail pool out of the drive elbow and fills the bore through the wall', () => {
  const model = ram({id: 444});
  const {drivePipe, tankWater, bodyWater} = model.root.userData.blocks;
  const tank = solidSurface(tankWater.geometry);
  const feed = model.root.children.find(o => o.userData.role === 'water-current-in-drive-pipe');
  const path = drivePipe.userData.curve;
  const side = new THREE.Vector3();
  for (let i = 0; i <= 144; i++) {
    const u = i / 144;
    const p = path.getPointAt(u), t = path.getTangentAt(u);
    side.set(t.y, -t.x, 0);
    for (const shift of [-.13, 0, .13]) {
      const q = p.clone().addScaledVector(side, shift).setZ(-.038);
      assert.ok(!tank.inside(q), 'drive pipe occupied by tank water at ' + u);
    }
  }
  assert.ok(tank.inside(new THREE.Vector3(-1, -1.35, -.24)));
  assert.ok(tank.inside(new THREE.Vector3(-1, -1.1, -.11)));
  bodyWater.geometry.computeBoundingBox();
  assert.ok(feed.path.points.at(-1).x >= bodyWater.geometry.boundingBox.min.x);
  disposeObject3D(model.root);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {disposeObject3D} from '../src/simulation/dispose-model.js';
import {createAuthoredOvershotWaterWheelMovement as make430} from '../src/simulation/authored-overshot-water-wheels.js';
import {createAuthoredUndershotWaterWheelMovement as make431} from '../src/simulation/authored-undershot-water-wheels.js';
import {createAuthoredBreastWaterWheelMovement as make432} from '../src/simulation/authored-breast-water-wheels.js';
import {createAuthoredHorizontalOvershotWaterWheelMovement as make433} from '../src/simulation/authored-horizontal-overshot-water-wheels.js';
import {createAuthoredFourneyronTurbineMovement as make434} from '../src/simulation/authored-fourneyron-turbines.js';
import {createAuthoredWarrenCentralDischargeTurbineMovement as make435} from '../src/simulation/authored-warren-central-discharge-turbines.js';
import {createAuthoredJonvalTurbineMovement as make436} from '../src/simulation/authored-jonval-turbines.js';
import {createAuthoredVoluteWaterWheelMovement as make437} from '../src/simulation/authored-volute-water-wheels.js';
import {createAuthoredBarkerReactionMillMovement as make438} from '../src/simulation/authored-barker-reaction-mills.js';

function check(id, label, verify) {
  test(`${id} ${label}`, () => {
    const create = [make430, make431, make432, make433, make434, make435, make436, make437, make438][id - 430];
    const model = create({id});
    try {
      model.update(0);
      model.root.updateMatrixWorld(true);
      verify(model, model.root.userData.blocks, model.root.userData.geometry);
    } finally { disposeObject3D(model.root); }
  });
}

const point = (mesh, k) => new THREE.Vector3().fromBufferAttribute(mesh.geometry.attributes.position, k)
  .applyMatrix4(mesh.matrixWorld);
const hits = (mesh, start, direction) => new THREE.Raycaster(start, direction).intersectObject(mesh, false);

for (const [id, width] of [[430, .598], [433, .226], [436, .499], [438, .326]]) {
  check(id, 'flume water spans a rectangular section and runs downhill', (_, b) => {
    const stream = b.feedWater ?? b.jet ?? b.chuteStream ?? b.inletStream;
    assert.equal(stream.ringSize, 8);
    const points = [0, 2, 4, 6].map(i => point(stream, i));
    const edge = points[1].clone().sub(points[0]);
    const across = points[2].clone().sub(points[1]);
    assert.ok(Math.abs(edge.length() - 2 * width) < 1e-6);
    assert.ok(Math.abs(edge.dot(across)) < 1e-6);
    assert.ok(points[2].clone().sub(points[3]).distanceTo(edge) < 1e-6);
    for (const [i, p] of stream.path.points.entries()) {
      if (i) assert.ok(p.y <= stream.path.points[i - 1].y + 1e-7);
    }
  });
}

for (const id of [436, 438]) {
  check(id, 'an uncapped sheet lands on the exact perimeter of its opening', (_, b) => {
    const pool = b.trunkWater ?? b.inletWaterBowl;
    const sheet = b.chuteStream ?? b.inletStream;
    assert.equal(sheet.caps.length, 1);
    const k = (sheet.path.points.length - 1) * sheet.ringSize;
    const rim = [0, 2, 4, 6].map(j => point(sheet, k + j));
    const y = new THREE.Box3().setFromObject(pool).max.y;
    for (const p of rim) assert.ok(Math.abs(p.y - y) < 1e-6);
    const center = rim.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(.25);
    const lid = p => hits(pool, p.clone().setY(y + .02), new THREE.Vector3(0, -1, 0))
      .filter(hit => Math.abs(hit.point.y - y) < 1e-5);
    assert.equal(lid(center).length, 0, 'no duplicate surface under the fall');
    for (const i of [0, 2]) {
      const edge = rim[i].clone().lerp(rim[i + 1], .5);
      assert.equal(lid(center.clone().lerp(edge, .99)).length, 0);
      assert.equal(lid(center.clone().lerp(edge, 1.01)).length, 1, 'pool reaches the sheet edge');
    }
  });
}

check(430, 'the falling feed lands on the passing boards or a pocket, never in mid-air', (model, b) => {
  const initial = b.feedSplash.instanceMatrix.array.slice();
  model.update(1.38);
  model.update(6);
  assert.deepEqual(b.feedSplash.instanceMatrix.array, initial, 'impact spray cannot lag by one frame');
  const jet = b.feedWater, end = jet.ringSize * (jet.path.points.length - 1);
  const p = jet.geometry.attributes.position;
  const parts = [...b.bucketGroups.map(group => group.children[0]), b.innerDrum, ...b.bucketWaterBodies];
  for (let i = 0; i <= 48; i++) {
    model.update(i * .5 / 48);
    model.root.updateMatrixWorld(true);
    for (const j of [0, 4]) {
      const landing = point(jet, end + j);
      assert.ok(Math.abs(landing.z) <= .451);
      let k = end + j;
      while (k >= 8 && p.getY(k - 8) === p.getY(k)) k -= 8;
      const d = landing.clone().sub(point(jet, k - 8)).normalize();
      const ray = new THREE.Raycaster(landing.clone().addScaledVector(d, -.01), d, 0, .021);
      assert.ok(ray.intersectObjects(parts.filter(m => m.visible), false).length, `dry at frame ${i}`);
    }
  }
});

check(431, 'the existing stream boundary carries the current with no submerged hose', (model, b) => {
  const streams = [];
  model.root.traverseVisible(m => { if (m.userData.waterStream) streams.push(m); });
  assert.equal(streams.length, 1);
  assert.equal(streams[0], b.channelWater);
  const start = b.channelWater.material.map.offset.y;
  model.update(.14);
  assert.notEqual(b.channelWater.material.map.offset.y, start);
});

check(432, 'immersed cells fill to the head and open into the tail at every pitch', (model, b) => {
  assert.equal(b.feedWater, b.headraceWater);
  let contact = 0, under = 0;
  for (let i = 0; i < 48; i++) {
    model.update(i / 128);
    model.root.updateMatrixWorld(true);
    for (const body of b.bucketWaterBodies) {
      const n = body.geometry.drawRange.count;
      if (!body.visible || !n) continue;
      const p = Array.from({length: n}, (_, k) => point(body, k));
      assert.ok(p.every(v => v.y >= -2.070001 && v.y <= .420001));
      const wet = p.filter(v => Math.abs(v.y + 2.07) < 1e-6);
      if (wet.length) {
        const xs = wet.map(v => v.x), x = (Math.min(...xs) + Math.max(...xs)) / 2;
        const ray = hits(b.tailrace, new THREE.Vector3(x, -2, 0), new THREE.Vector3(0, -1, 0));
        assert.ok(ray.every(h => Math.abs(h.point.y + 2.07) > 1e-5), 'no internal lid');
        contact++;
      }
      const center = new THREE.Vector3().setFromMatrixPosition(body.matrixWorld);
      if (center.x > 2 && center.y < -.12 && center.y > -.35) {
        const radii = p.map(v => Math.hypot(v.x, v.y));
        assert.ok(Math.min(...radii) < 1.86 && Math.max(...radii) > 2.77);
        assert.ok(Math.max(...p.map(v => v.y)) - Math.min(...p.map(v => v.y)) > .85);
        under++;
      }
    }
  }
  assert.ok(contact > 40 && under > 5);
});

for (const id of [434, 435]) {
  check(id, 'both edges of the sliding annular handoff remain coincident', (model, b, g) => {
    const handoff = id === 434 ? (g.guideOuterRadius + g.runnerInnerRadius) / 2
      : (g.guideInnerRadius + g.runnerOuterRadius) / 2;
    const ring = surfaces => surfaces.flatMap(surface => {
      const p = surface.geometry.attributes.position, result = [];
      for (let i = 0; i < p.count; i++) {
        if (Math.abs(Math.hypot(p.getX(i), p.getZ(i)) - handoff) < 1e-6) result.push(point(surface, i));
      }
      return result;
    });
    const fixed = ring(b.flowSheets);
    assert.ok(fixed.length > 400);
    for (const t of [0, .047, .231, 2.13, g.cycleDuration]) {
      model.update(t);
      model.root.updateMatrixWorld(true);
      const moving = ring(b.runnerSheets);
      assert.ok(moving.length > 400);
      for (const q of fixed) assert.ok(moving.some(p => q.distanceToSquared(p) < 1e-12));
    }
  });
}

check(437, 'the inlet opens into the scroll, then water descends over the four tilted sectors', (_, b) => {
  const ray = hits(b.scrollWater, new THREE.Vector3(-.3, 0, -3), new THREE.Vector3(1, 0, 0));
  assert.ok(ray.every(h => Math.abs(h.point.x) > .01));
  assert.equal(b.escapeStreams.length, 4);
  for (const stream of b.escapeStreams) {
    const p = stream.geometry.attributes.position;
    for (let k = 0; k < p.count; k++) {
      if (k < 25) assert.ok(Math.abs(p.getY(k) - .44) < 1e-6);
      else assert.ok(p.getY(k) < p.getY(k - 25));
    }
    assert.ok(p.getY(p.count - 1) < -1.4);
  }
});

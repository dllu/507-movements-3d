import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3, Vector3} from 'three';
import {createAuthoredSelfActingWeirMovement as weir} from '../src/simulation/authored-self-acting-weirs.js';
import {disposeObject3D} from '../src/simulation/dispose-model.js';
import {STREAM_GRAVITY} from '../src/simulation/water-stream.js';

// Weld by actual Float32 position, including the duplicated vertices at
// hard corners. Only oppositely wound triangle edges can cancel.
function rim({attributes: {position}, index, drawRange}) {
  const keys = Array.from({length: position.count}, (_, i) =>
    [position.getX(i), position.getY(i), position.getZ(i)].join(','));
  const key = i => keys[index ? index.getX(i) : i];
  const edges = new Set();
  const end = Math.min(drawRange.count, index?.count ?? position.count);
  for (let i = 0; i < end; i += 3) {
    for (let k = 0; k < 3; k++) {
      const a = key(i + k), b = key(i + (k + 1) % 3);
      assert.notEqual(a, b);
      const edge = a + '|' + b;
      assert.ok(!edges.has(edge), 'duplicate face or inconsistent winding');
      if (!edges.delete(b + '|' + a)) edges.add(edge);
    }
  }
  return edges;
}

test('463 the overflow shares two open four-edge rims with the pools throughout the cycle', () => {
  const model = weir({id: 463});
  const {blocks: {notchFlow, upstreamWater}, geometry: g} = model.root.userData;
  const splash = model.root.getObjectByProperty('isInstancedMesh', true);
  const poolBuffer = upstreamWater.geometry.attributes.position;
  const sheetBuffer = notchFlow.geometry.attributes.position;
  for (let i = 0; i <= 256; i++) {
    model.update(g.cycleDuration * i / 256);
    assert.equal(upstreamWater.geometry.attributes.position, poolBuffer);
    assert.equal(notchFlow.geometry.attributes.position, sheetBuffer);
    const pools = rim(upstreamWater.geometry);
    const sheet = rim(notchFlow.geometry);
    assert.equal(pools.size, 8);
    assert.equal(sheet.size, 8);
    const atTail = [];
    for (const edge of sheet) {
      const [a, b] = edge.split('|');
      assert.ok(pools.has(b + '|' + a), 'open seam at step ' + i + ' ' + edge);
      const p = new Vector3().fromArray(a.split(',').map(Number));
      if (p.y === Math.fround(g.downstreamWaterLevel)) atTail.push(p);
    }
    assert.equal(atTail.length, 4);
    const footprint = new Box3().setFromPoints(atTail).expandByScalar(1e-6);
    for (const drop of splash.drops) {
      assert.ok(footprint.containsPoint(splash.origin.clone().add(drop.jitter)));
    }
  }
  disposeObject3D(model.root);
});

test('463 the sheet fills the tilted notch and contracts with speed in free flight', () => {
  const model = weir({id: 463});
  const {blocks: {notchFlow, upstreamWater, upperLeaf}, geometry: g, stateAtTime} = model.root.userData;
  const {position, uv, color} = notchFlow.geometry.attributes;
  const {times, speeds} = notchFlow.path;
  const wet = .008, width = g.notchWidth - 2 * wet;
  const near = (x, y) => assert.ok(Math.abs(x - y) < 2e-6, x + ' != ' + y);
  for (let i = 0; i <= 128; i++) {
    const time = g.cycleDuration * i / 128;
    model.update(time);
    model.root.updateMatrixWorld(true);
    const state = stateAtTime(time);
    const toLeaf = upperLeaf.matrixWorld.clone().invert();
    // Group the rendered cross sections by their flight-time texture coordinate.
    const sections = new Map();
    for (let j = 0; j < position.count; j++) {
      const v = uv.getY(j);
      if (!sections.has(v)) sections.set(v, new Map());
      const p = new Vector3().fromBufferAttribute(position, j);
      sections.get(v).set(p.toArray().join(','), p);
      assert.equal(color.getW(j), 1, 'no fade at either join');
      assert.ok(p.y >= Math.fround(g.downstreamWaterLevel));
    }
    assert.equal(sections.size, times.length);
    const entryX = -g.upperThickness / 2 - wet;
    // As the wedge between the leaves opens, even the short edge over
    // the lower leaf must stay behind the inclined head boundary.
    const pool = upstreamWater.geometry;
    const p = new Vector3();
    for (let k = 0; k < pool.drawRange.count; k++) {
      p.fromBufferAttribute(pool.attributes.position, k);
      if (p.y > state.contactPoint.y) assert.ok(p.applyMatrix4(toLeaf).x <= entryX + 1e-6);
    }
    const bottom = g.notchBottomLocal + wet;
    const top = (state.waterLevel - g.upperPivot.y - entryX * state.upperNormal.y) / state.upperNormal.x;
    const flux = width * (top - bottom) * speeds[0];
    let previousWidth = width;
    for (const [j, section] of [...sections.values()].entries()) {
      assert.equal(section.size, 4);
      const corners = [...section.values()];
      const span = 2 * Math.abs(corners[0].z);
      assert.ok(span <= previousWidth + 1e-6);
      previousWidth = span;
      const normal = new Vector3(STREAM_GRAVITY * Math.max(0, times[j]) - speeds[0] * state.upperNormal.y,
        speeds[0] * state.upperNormal.x, 0).normalize();
      const heights = corners.map(p => p.dot(normal));
      const depth = Math.max(...heights) - Math.min(...heights);
      near(span * depth * speeds[j], flux);
      if (times[j] > 0) continue;
      for (const p of corners) {
        p.applyMatrix4(toLeaf);
        near(Math.abs(p.z), width / 2);
        near(p.x, g.upperThickness / 2 + times[j] * speeds[j]);
        near(p.y, p.y > (top + bottom) / 2 ? top : bottom);
      }
    }
  }
  disposeObject3D(model.root);
});

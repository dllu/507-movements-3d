import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {Vector3} from 'three';
import {createMovementModel} from '../src/simulation/registry.js';
import {solidSurface} from './helpers/solid-surface.mjs';
import {applyShadowPolicy} from '../src/simulation/shadow-policy.js';
import {disposeObject3D} from '../src/simulation/dispose-model.js';

const catalog = JSON.parse(readFileSync(new URL('../src/data/movements.json', import.meta.url))).movements;
function check(id, title, run) {
  test(id + ' ' + title, () => {
    const model = createMovementModel(catalog[id - 1]);
    try {
      applyShadowPolicy(model.root);
      model.root.updateMatrixWorld(true);
      run(model.root.userData, model);
    } finally {
      disposeObject3D(model.root);
    }
  });
}

// One edge from each skin at a join. A gap breaks the match and a pair
// of touching end caps closes both rings, leaving no open edges to match.
function boundary(mesh) {
  const {index, attributes: {position}} = mesh.geometry;
  const counts = new Map();
  const ids = Array.from({length: position.count}, (_, i) =>
    new Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld)
      .toArray().map(x => Math.round(x * 1e5)).join(','));
  const point = i => ids[index ? index.getX(i) : i];
  for (let i = 0; i < (index?.count ?? position.count); i += 3) {
    for (let k = 0; k < 3; k++) {
      const a = point(i + k), b = point(i + (k + 1) % 3);
      if (a === b) continue;
      const key = a < b ? a + '|' + b : b + '|' + a;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return new Set([...counts].filter(([, count]) => count === 1).map(([edge]) => edge));
}

for (const id of [445, 446]) check(id, 'the stream joins the orifice and both sides of the curtain meet the pool', (data, model) => {
  const {waterBody, lowerWater, reservoirWater} = data.blocks;
  const top = boundary(reservoirWater), bottom = boundary(lowerWater);
  for (const phase of [0, .25, .52, .76, .80, .88, .96]) {
    model.update(phase * data.geometry.cycleDuration);
    const sheet = boundary(waterBody);
    // The stream is a half-section. Only the straight chords in the
    // engraving's cut plane are exposed, one above and two below.
    for (const [ring, chords] of [[top, 1], [bottom, 2]]) {
      assert.equal(ring.size, 49 * chords);
      const open = [...ring].filter(edge => !sheet.has(edge));
      assert.equal(open.length, chords);
      for (const edge of open) assert.ok(edge.split('|').every(p => p.endsWith(',0')), edge);
    }
  }
});

for (const id of [455, 465]) check(id, 'pipe water shares an open rim with the receiving water', ({blocks: b}) => {
  const tank = boundary(id === 455 ? b.annulusWater : b.reservoir);
  const streams = id === 455 ? [b.inletWater, b.outletWater] : [b.deliveryDischarge];
  for (const stream of streams) {
    const pipe = boundary(stream);
    assert.equal(pipe.size, stream.options.radialSegments);
    for (const edge of pipe) assert.ok(tank.has(edge), 'unmatched pipe rim ' + edge);
  }
});

check(461, 'a continuous back plate separates the two top runs, each with its own wet exit', ({geometry: g, blocks: b, stateAtTime}) => {
  const [odd, even] = g.dischargeWindows;
  assert.ok(odd[1] < even[0]);
  const back = solidSurface(b.conduit.frontBack.geometry);
  const left = g.leftBoxes[4], top = g.topOutlet.y;
  const crossing = left.clone().addScaledVector(g.diagonal, (top - left.y) / g.diagonal.y);
  for (const x of [-0.05, 0, 0.05]) for (const y of [-0.05, 0, 0.05]) {
    assert.ok(back.inside(crossing.clone().add(new Vector3(x, y, -0.02))), 'no port at crossing');
  }
  for (let i = 0; i <= 720; i++) {
    const {transfers} = stateAtTime(i * g.cycleDuration / 720);
    const wet = g.channels.filter((run, k) => run.to === null && transfers[k].volume > 1e-9);
    assert.ok(wet.length <= 1);
  }
});

function uniforms(mesh) {
  const shader = {vertexShader: '', fragmentShader: '', uniforms: {}};
  mesh.material.onBeforeCompile(shader);
  return shader.uniforms;
}

check(464, 'the depth transitions start inside the submerged mouths and the backing stays free of pipe shadows',
  ({blocks: b, geometry: g}) => {
    assert.equal(b.casting.receiveShadow, false);
    const bowl = uniforms(b.bowlWater), foot = uniforms(b.rightWater);
    assert.equal(bowl.waterColumn.value.z, g.pipe.bottom);
    assert.equal(foot.waterColumn.value.z, g.tubeEnd);
    assert.equal(bowl.waterLevel.value.y, g.bowlLevel);
    assert.equal(foot.waterLevel.value.y, g.footLevel);
    const {x, y} = foot.waterColumn.value;
    assert.ok(g.leg.inner < x && x < g.leg.hollowInner && g.leg.hollowOuter < y && y < g.leg.outer);
    assert.ok(g.pipe.bore < bowl.waterColumn.value.y && bowl.waterColumn.value.y < g.pipe.outer);
  });

check(463, 'the tint transition follows the two faces of the lower gate', ({blocks, geometry: g}, model) => {
  const plane = uniforms(blocks.upstreamWater).waterGate.value;
  const p = new Vector3();
  for (let i = 0; i <= 64; i++) {
    model.update(g.cycleDuration * i / 64);
    model.root.updateMatrixWorld(true);
    for (const side of [-1, 1]) {
      p.set(g.lowerCentreOffset + side * g.lowerThickness / 2, 0, 0).applyMatrix4(blocks.lowerLeaf.matrixWorld);
      assert.ok(Math.abs(plane.x * p.x + plane.y * p.y - plane.z - side * plane.w) < 1e-6);
    }
  }
});

for (const id of [479, 480]) check(id, 'the tint separates at the moving bell and reaches both free levels', ({blocks, geometry: g}, model) => {
  const {waterColumn, waterLevel} = uniforms(blocks.water.body);
  const c = waterColumn.value;
  for (let i = 0; i <= 64; i++) {
    model.update(g.cycleDuration * i / 64);
    assert.equal(c.z, blocks.water.heights[1]);
    assert.ok(c.z < c.w && c.w < g.innerWaterY);
    assert.ok(c.y > g.bellRadius - g.bellWall && c.y < g.bellRadius);
    assert.deepEqual(waterLevel.value.toArray(), [g.innerWaterY, g.waterY]);
  }
});

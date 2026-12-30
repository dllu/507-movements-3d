import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import * as THREE from 'three';
import {createMovementModel} from '../src/simulation/registry.js';
import {guidedPath, WaterStream} from '../src/simulation/water-stream.js';

const catalog = JSON.parse(await readFile(new URL('../src/data/movements.json', import.meta.url)));
const model = id => createMovementModel(catalog.movements[id - 1]);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);
const point = (p, i) => new THREE.Vector3().fromBufferAttribute(p, i);
const byRole = (root, role) => root.getObjectsByProperty('isMesh', true).find(m => m.userData.role === role);

test('a rectangular stream has four flat faces, shared corner coordinates and outward caps', () => {
  const path = guidedPath([new THREE.Vector3(), new THREE.Vector3(2, 0, 0)], {samples: 6});
  const sheet = new WaterStream(path, {rectangular: true, width: .3, thickness: .06, widthExponent: 0});
  const {index, attributes: {position, normal, uv}} = sheet.geometry;
  assert.equal(sheet.ringSize, 8);
  for (const flow of [1, .13, .7]) {
    sheet.setFlow(flow);
    assert.equal(position, sheet.geometry.attributes.position);
    for (let j = 0; j < 8; j += 2) {
      const corner = point(position, j);
      const previous = (j + 7) % 8;
      near(corner.distanceTo(point(position, previous)), 0);
      near(Math.abs(corner.z), .3);
      near(Math.abs(corner.y), .06 * flow);
      near(point(normal, j).dot(point(normal, previous)), 0);
      if (j) near(uv.getX(j), uv.getX(previous));
    }
    for (let i = 0; i < index.count; i += 3) {
      const [a,b,c] = [0,1,2].map(k => point(position, index.getX(i + k)));
      const tri = b.sub(a).cross(c.sub(a));
      assert.ok(tri.length() > 0);
      near(tri.normalize().dot(point(normal, index.getX(i))), 1);
    }
  }
});

for (const id of [441, 442, 443, 445, 446, 447]) {
  test(`${id} animates the actual water boundary and wraps its current`, () => {
    const m = model(id);
    const currents = [];
    m.root.traverseVisible(o => { if (o.userData.waterCurrent) currents.push(o); });
    assert.equal(currents.length, [445,446].includes(id) ? 2 : 1);
    for (const mesh of currents) {
      const current = mesh.userData.waterCurrent;
      assert.ok(!mesh.userData.waterStream);
      assert.equal(mesh.receiveShadow, false);
      const shader = {uniforms: {}, vertexShader: '', fragmentShader: '#include <opaque_fragment>'};
      mesh.material.onBeforeCompile(shader);
      assert.equal(shader.uniforms.currentMap.value, current.map);
      assert.equal(shader.uniforms.currentTravel, current.travel);
      assert.ok(shader.fragmentShader.includes('texture2D(currentMap'));
      near(id === 443 ? current.axis.y : current.axis.x, 1);
      m.update(.25 / current.rate);
      near(current.travel.value, .25);
      m.update(m.root.userData.animationTiming.authoredCyclePeriod + .25 / current.rate);
      near(current.travel.value, .25);
    }
  });
}

test('444 the supply lands edge to edge and the drive and delivery passages stay open', () => {
  const {root} = model(444);
  root.updateMatrixWorld();
  const {supply, reservoirWater, bodyWater, neckWater, vesselWater} = root.userData.blocks;
  const drive = byRole(root, 'water-current-in-drive-pipe');
  assert.equal(supply.options.rectangular, true);
  assert.equal(supply.caps.length, 1);
  assert.equal(drive.caps.length, 0);
  const positions = mesh => {
    const p = mesh.geometry.attributes.position;
    return Array.from({length: p.count}, (_, i) => point(p, i).applyMatrix4(mesh.matrixWorld));
  };
  function joined(ring, vessel) {
    const vertices = positions(vessel);
    assert.ok(ring.length > 2);
    for (const v of ring) assert.ok(vertices.some(p => p.distanceTo(v) < 1e-6), v.toArray().join());
  }
  const last = (s) => (s.path.points.length - 1) * s.ringSize;
  joined(positions(supply).slice(last(supply), last(supply) + supply.ringSize), reservoirWater);
  const visible = p => p.z <= -.006 + 1e-6;
  joined(positions(drive).slice(0, drive.ringSize).filter(visible), reservoirWater);
  joined(positions(drive).slice(last(drive)).filter(visible), bodyWater);
  const neck = positions(neckWater);
  const top = Math.max(...neck.map(p => p.y));
  joined(neck.filter(p => Math.abs(p.y - top) < 1e-6), vesselWater);
});

test('473 pressure moves only the waterline inside the bell', () => {
  const m = model(473);
  const {blocks, gasStateAtPhase, geometry} = m.root.userData;
  const {levels, column} = blocks.outerWater.userData.waterSurface;
  for (let i = 0; i <= 48; i++) {
    m.update(i / 48 * m.root.userData.animationTiming.authoredCyclePeriod);
    const state = gasStateAtPhase(i / 48);
    near(levels.y, geometry.externalWaterLineY);
    near(levels.x, state.internalWaterLineY);
    assert.ok(column.z < state.bellRimY && column.w > column.z);
  }
});

for (const id of [475, 476]) {
  test(`${id} keeps the issuing spill attached to the full, uncapped pipe even at shutoff`, () => {
    const m = model(id);
    const {blocks: b, geometry} = m.root.userData;
    const pipe = b.waterFill.at(-1), jet = b.dischargeJet;
    const p = pipe.geometry.attributes.position;
    for (const f of [0, .2, .40, .41, .63, .849, .853, .869, .885, .89, .91, .99]) {
      m.update(f * geometry.cycleDuration);
      if (f === 0) assert.ok(!pipe.visible || pipe.material.opacity === 0);
      assert.equal(jet.visible, f > .4 && f < .89);
      if (!jet.visible) continue;
      assert.ok(!b.waterSurface.visible);
      for (const mesh of b.waterFill) {
        assert.ok(mesh.visible);
        near(mesh.material.opacity, .62);
        near(mesh.material.map.offset.y, jet.material.map.offset.y);
      }
      const level = id === 475 ? b.waterSurface.position.y : pipe.userData.waterLevelY;
      near(level, jet.position.y);
      if (id === 476) assert.ok(pipe.geometry.drawRange.count < p.count);
    }
    m.update(.68 * geometry.cycleDuration);
    m.root.updateMatrixWorld();
    const rim = [];
    for (let i = 0; i < p.count; i++) {
      const v = point(p, i).applyMatrix4(pipe.matrixWorld);
      if (Math.abs(v.y - jet.position.y) < 1e-6 && v.z < 1e-6) rim.push(v);
    }
    for (let j = 0; j <= (id === 475 ? 32 : 40); j++) {
      const v = point(jet.geometry.attributes.position, j).applyMatrix4(jet.matrixWorld);
      assert.ok(rim.some(r => r.distanceTo(v) < 1e-6), v.toArray().join());
    }
  });
}

test('477 open condensate film connects the seat, cone and outlet at every lift', () => {
  const m = model(477);
  const {blocks: {condensateFilm: film, condensatePool: pool, condensateOutlet: outlet}, geometry} = m.root.userData;
  const xyz = mesh => mesh.geometry.attributes.position;
  for (let i = 0; i < 80; i++) {
    m.update(geometry.cycleDuration * i / 80);
    assert.equal(film.visible, outlet.visible);
    if (!film.visible) continue;
    for (let j = 0; j <= 48; j++) {
      near(point(xyz(pool), 6 * j).distanceTo(point(xyz(film), 25 * j)), 0);
      near(point(xyz(film), 25 * j + 24).distanceTo(point(xyz(outlet), 3 * j)), 0);
    }
    for (let k = 1; k < 25; k++) assert.ok(xyz(film).getY(k) <= xyz(film).getY(k - 1));
  }
});

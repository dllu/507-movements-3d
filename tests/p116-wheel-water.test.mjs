import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {createAuthoredOvershotWaterWheelMovement as vertical} from '../src/simulation/authored-overshot-water-wheels.js';
import {createAuthoredHorizontalOvershotWaterWheelMovement as horizontal} from '../src/simulation/authored-horizontal-overshot-water-wheels.js';
import {createAuthoredBarkerReactionMillMovement as reaction} from '../src/simulation/authored-barker-reaction-mills.js';
import {disposeObject3D} from '../src/simulation/dispose-model.js';
import {solidSurface} from './helpers/solid-surface.mjs';

const eachVertex = (mesh, check) => {
  const p = mesh.geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let k = 0; k < p.count; k++) check(v.fromBufferAttribute(p, k).applyMatrix4(mesh.matrixWorld));
};

for (const [id, create] of [[430, vertical], [433, horizontal]]) {
  test(`${id} moving discharge clears the actual boards over a full pitch`, () => {
    const model = create({id});
    try {
      const {blocks: b, geometry: g} = model.root.userData;
      const boards = (b.bucketGroups ?? b.bladeGroups).map(group => group.children[0]);
      const surfaces = boards.map(board => solidSurface(board.geometry));
      const streams = b.dischargeSheets ?? [...b.spills, ...b.films];
      const buffers = streams.map(s => s.geometry.attributes.position.array);
      const q = new THREE.Vector3();
      for (let frame = 0; frame <= 48; frame++) {
        model.update(frame / 48 * g.cycleDuration / boards.length);
        model.root.updateMatrixWorld(true);
        const inverses = boards.map(board => board.matrixWorld.clone().invert());
        let attached = 0, landing = 0;
        for (const [i, stream] of streams.entries()) {
          if (!stream.visible) continue;
          assert.equal(stream.geometry.attributes.position.array, buffers[i]);
          eachVertex(stream, p => {
            if (id === 430) {
              assert.ok(p.y >= -3.070001);
              assert.ok(Math.abs(p.z) < 0.51);
            }
            surfaces.forEach((surface, j) => {
              q.copy(p).applyMatrix4(inverses[j]);
              if (surface.inside(q)) assert.ok(surface.distance(q) < 3e-7, `board ${j} frame ${frame}`);
            });
          });
          if (id === 430) {
            const {points, times} = stream.path;
            if (times[0] === 0) {
              const distance = Math.min(...surfaces.map((s, j) =>
                s.distance(q.copy(points[0]).applyMatrix4(inverses[j]))));
              assert.ok(distance < 0.075, `lip gap ${distance}`);
              attached++;
            }
            if (points.at(-1).y <= -3.06999) landing++;
          }
        }
        if (id === 430) assert.ok(attached && landing, `no active lip or impact at frame ${frame}`);
      }
    } finally { disposeObject3D(model.root); }
  });
}

for (const [id, create, halfWidth] of [[433, horizontal, 0.23], [438, reaction, 0.33]]) {
  test(`${id} open spout has level lips and contains the approaching stream`, () => {
    const model = create({id});
    try {
      model.root.updateMatrixWorld(true);
      const b = model.root.userData.blocks;
      const trough = b.flume ?? b.inletFlume;
      const stream = b.jet ?? b.inletStream;
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(trough.quaternion);
      const across = new THREE.Vector3(0, 0, 1).applyQuaternion(trough.quaternion);
      assert.ok(up.y > 0.7 && Math.abs(across.y) < 1e-9);
      const inverse = trough.matrixWorld.clone().invert();
      trough.geometry.computeBoundingBox();
      let checks = 0;
      eachVertex(stream, p => {
        p.applyMatrix4(inverse);
        if (p.x >= trough.geometry.boundingBox.max.x - 1e-5) return;
        assert.ok(p.y >= -0.05001 && p.y < 0.11 && Math.abs(p.z) < halfWidth);
        checks++;
      });
      assert.ok(checks > 100);
    } finally { disposeObject3D(model.root); }
  });
}

test('438 hopper water excludes the shaft wall and exhausts follow release-time velocities', () => {
  const model = reaction({id: 438});
  try {
    const {blocks: b, stateAtTime, geometry: g} = model.root.userData;
    model.root.updateMatrixWorld(true);
    const shaft = solidSurface(b.shaft.geometry);
    const inverse = b.shaft.matrixWorld.clone().invert();
    eachVertex(b.inletWaterBowl, p => assert.ok(!shaft.inside(p.applyMatrix4(inverse))));
    for (const t of [0, 0.375, 1.12, 2.31, g.cycleDuration]) {
      model.update(t);
      model.root.updateMatrixWorld(true);
      b.exhaustJets.forEach((jet, arm) => {
        assert.ok(jet.sectionAt(0)[0] < 0.085);
        jet.path.points.forEach((p, i) => {
          const age = jet.path.times[i];
          const source = stateAtTime(t - age).nozzles[arm];
          const expected = source.nozzlePoint.clone().addScaledVector(source.absoluteJetVelocity, age);
          expected.y -= 4.905 * age * age;
          assert.ok(p.clone().applyMatrix4(jet.matrixWorld).distanceTo(expected) < 1e-8);
        });
      });
    }
  } finally { disposeObject3D(model.root); }
});

test('wheel sprays keep instance buffers and repeat across the playback seam', () => {
  for (const [id, create] of [[430, vertical], [433, horizontal], [438, reaction]]) {
    const model = create({id});
    try {
      const sprays = [];
      model.root.traverse(o => { if (o.userData.role?.startsWith('water-spray-from-')) sprays.push(o); });
      const buffers = sprays.map(s => s.instanceMatrix.array);
      const frame = (time) => {
        model.update(time);
        const matrices = [];
        sprays.forEach((s, i) => {
          assert.equal(s.instanceMatrix.array, buffers[i]);
          matrices.push(...buffers[i].subarray(0, s.count * 16));
        });
        return matrices;
      };
      const initial = frame(0.17);
      const middle = frame(0.27);
      const end = frame(0.17 + model.root.userData.geometry.cycleDuration);
      assert.ok(initial.length > 0 && initial.every(Number.isFinite));
      assert.notDeepEqual(initial, middle);
      assert.equal(initial.length, end.length);
      assert.ok(initial.every((x, i) => Math.abs(x - end[i]) < 1e-6));
    } finally { disposeObject3D(model.root); }
  }
});

import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createAuthoredIntermittentMovement as create } from '../src/simulation/authored-intermittent.js';
import { surfaceTriangles } from './helpers/solid-surface.mjs';

// 082 uses this wheel only in the synchronous reference model. The production
// MuJoCo treadle has a separate wheel.
for (const id of [73, 82, 206, 225, 235, 236, 240, 241]) {
  test(`${id} ratchet leaves its full circular hub seat open`, () => {
    const model = create({ id });
    const wheels = [];
    model.root.traverseVisible(o => { if (o.userData.springIndexedRatchetBody) wheels.push(o); });
    assert.equal(wheels.length, 1);
    const wheel = wheels[0], { boreRadius, depth } = wheel.parent.parent.userData;
    const triangles = surfaceTriangles(wheel.geometry);
    const probe = new THREE.Vector3();
    // No triangles spanning the shaft passage, including either end cap.
    for (const z of [-depth / 2, 0, depth / 2]) {
      const center = new THREE.Vector3(0, 0, z);
      const distance = Math.min(...triangles.map(t => t.closestPointToPoint(center, probe).distanceTo(center)));
      assert.ok(distance > boreRadius * 0.999 && distance <= boreRadius + 1e-7, `passage radius ${distance}`);
    }
    // The wall must also be present on all sides of the hub.
    for (let i = 0; i < 32; i++) {
      const angle = (i + 0.5) * Math.PI / 16;
      const wall = new THREE.Vector3(Math.cos(angle), Math.sin(angle), 0).multiplyScalar(boreRadius);
      assert.ok(triangles.some(t => t.closestPointToPoint(wall, probe).distanceTo(wall) < boreRadius * 0.001));
    }
  });
}

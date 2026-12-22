import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import * as THREE from 'three';
import { createMovementModel } from '../src/simulation/registry.js';
import { solidSurface } from './helpers/solid-surface.mjs';

const catalog = JSON.parse(await readFile(new URL('../src/data/movements.json', import.meta.url)));

function checkSurface({ geometry, name }) {
  const { position, color, normal } = geometry.attributes;
  assert.equal(color.count, position.count);
  for (const attr of [position, color, normal]) assert.ok(attr.array.every(Number.isFinite));
  const edges = new Set(), neighbors = Array.from({ length: position.count }, () => []);
  const index = geometry.index.array;
  const triangle = new THREE.Triangle();
  for (let i = 0; i < index.length; i += 3) {
    triangle.setFromAttributeAndIndices(position, index[i], index[i + 1], index[i + 2]);
    assert.ok(triangle.getArea() > 0, name + ' has a collapsed triangle');
    for (let j = 0; j < 3; ++j) {
      const a = index[i + j], b = index[i + (j + 1) % 3];
      neighbors[a].push(b);
      edges.add(a * position.count + b);
    }
  }
  assert.equal(edges.size, index.length, name + ' repeats a directed edge');
  const visited = new Set([0]);
  for (const a of visited) {
    for (const b of neighbors[a]) {
      assert.ok(edges.has(b * position.count + a), name + ' has an open edge');
      visited.add(b);
    }
  }
  assert.equal(visited.size, position.count, name + ' has a detached component');
}

test('each grip is one closed skin, including the thumb, fingertips and wrist', () => {
  for (const id of [12, 377]) {
    const { root } = createMovementModel(catalog.movements[id - 1]);
    if (id === 12) {
      checkSurface(root.getObjectByName('hand-fist'));
      checkSurface(root.getObjectByName('hand-cuff'));
    } else {
      checkSurface(root.getObjectByName('grip-fist'));
    }
  }
});

// Compare actual strand vertices, including the loose end, with the closed
// surfaces in the hand's local frame. Only rebuild a BVH when the wrist moves.
function clearanceTo(part) {
  const point = new THREE.Vector3();
  let version, surface;
  return (rope) => {
    const { position } = part.geometry.attributes;
    if (version !== position.version) {
      version = position.version;
      surface = solidSurface(part.geometry);
    }
    const local = part.matrixWorld.clone().invert().multiply(rope.matrixWorld);
    let gap = Infinity;
    const vertices = rope.geometry.attributes.position;
    for (let i = 0; i < vertices.count; ++i) {
      point.fromBufferAttribute(vertices, i).applyMatrix4(local);
      if (surface.box.distanceToPoint(point) > 0.2) continue;
      gap = Math.min(gap, surface.signedDistance(point));
    }
    return gap * part.getWorldScale(point).x;
  };
}

// Average the centres of the three rendered end caps. The initial path in
// geometry.parameters can stay unchanged while the belt reuses its buffers.
function ropeEnd(mesh, last) {
  const { attributes, _laid: { along, around }, userData } = mesh.geometry;
  const { strands } = userData.ropeLay;
  const centre = new THREE.Vector3(), cap = new THREE.Vector3();
  const side = (along + 1) * around;
  for (let i = 0; i < strands; i++) {
    const index = i * (side + 2) + side + (last ? 1 : 0);
    centre.add(cap.fromBufferAttribute(attributes.position, index));
  }
  return mesh.localToWorld(centre.divideScalar(strands));
}

for (const id of [12, 14, 15, 16, 17, 18, 19, 20, 21, 22, 420]) {
  test('movement ' + id + ' joins both rope sections at a close grip clear of skin and cloth', () => {
    const model = createMovementModel(catalog.movements[id - 1]);
    const { root } = model;
    const hand = root.getObjectByName('plate-12-hauling-hand');
    const tail = hand.getObjectByName('loose-rope-tail');
    const skinGap = clearanceTo(hand.getObjectByName('hand-fist'));
    const clothGap = clearanceTo(hand.getObjectByName('hand-cuff'));
    let span = root.userData.blocks?.pullCord;
    root.traverse(({ userData }) => {
      if (userData.mechanismRope && (id === 12 || userData.beyondPlateCropBelowY != null)) {
        span = userData.mesh;
      }
    });
    const steps = id === 420 ? 40 : 8;
    for (let i = 0; i <= steps; i++) {
      model.update(root.userData.animationTiming.authoredCyclePeriod * i / steps);
      root.updateMatrixWorld(true);
      const end = ropeEnd(span, id !== 12);
      const start = ropeEnd(tail, false);
      assert.ok(start.distanceTo(end) < 1e-6, 'rope joint at sample ' + i);
      const grip = Math.min(skinGap(tail), skinGap(span));
      assert.ok(grip > 0 && grip < 0.02, 'finger gap at sample ' + i + ' was ' + grip);
      assert.ok(Math.min(clothGap(tail), clothGap(span)) > 0, 'rope through sleeve at sample ' + i);
    }
  });
}

test('movement 12 bends below the palm and returns without drift', () => {
  const model = createMovementModel(catalog.movements[11]);
  const { root } = model;
  const skin = root.getObjectByName('hand-fist').geometry.attributes.position.array;
  const cuff = root.getObjectByName('hand-cuff').geometry.attributes.position.array;
  const rest = skin.slice(), cloth = cuff.slice();
  const period = root.userData.animationTiming.authoredCyclePeriod;
  for (const phase of [0.25, 0.75]) {
    model.update(period * phase);
    assert.notDeepEqual(cuff, cloth);
    assert.notDeepEqual(skin, rest);
    for (let i = 0; i < skin.length; i += 3) {
      if (rest[i] >= -0.15) assert.deepEqual(skin.subarray(i, i + 3), rest.subarray(i, i + 3));
    }
  }
  model.update(period);
  assert.deepEqual(skin, rest);
  assert.deepEqual(cuff, cloth);
});

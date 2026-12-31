import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import catalog from '../src/data/movements.json' with {type: 'json'};
import { createMovementModel } from '../src/simulation/registry.js';
import { springPolylineLength } from '../src/simulation/spring-length.js';

function swing(values) {
  return Math.max(...values) - Math.min(...values);
}

// Check the actual neutral axis of the solid, independent of the length
// calculation used to bend it. Compare samples at least half a turn apart.
function midpoint(position, a, b) {
  return new Vector3().fromBufferAttribute(position, a)
    .lerp(new Vector3().fromBufferAttribute(position, b), 0.5);
}

function checkTurns(points, halfTurn, width) {
  const clearance = width ** 2;
  for (let i = halfTurn; i < points.length; i++) {
    for (let j = 0; j <= i - halfTurn; j++) {
      if (points[i].distanceToSquared(points[j]) < clearance) {
        assert.fail(`turns overlap at samples ${i} and ${j}`);
      }
    }
  }
}

for (const [id, period] of [[357, 8], [391, 8], [400, 6]]) {
  test(id + ' opens its turns without flattening, stretching or binding the wire', () => {
    const model = createMovementModel(catalog.movements[id - 1]);
    const b = model.root.userData.blocks;
    const wire = b.springL?.children[0] ?? b.spring ?? b.returnSpring;
    const geometry = wire.geometry;
    const position = geometry.attributes.position;
    const lengths = [], spans = [];
    const vertex = new Vector3();
    for (let i = 0; i <= 64; i++) {
      model.update(period * i / 64);
      model.root.updateMatrixWorld(true);
      assert.equal(wire.geometry.attributes.position, position);
      assert.ok(wire.getWorldScale(new Vector3()).distanceTo(new Vector3(1, 1, 1)) < 1e-10);
      const { turns, wireRadius, segments = geometry.parameters?.tubularSegments,
        sides = geometry.parameters?.radialSegments } = geometry.userData.coil;
      const stride = geometry.type === 'TubeGeometry' ? sides + 1 : sides;
      const centers = [];
      for (let k = 0; k <= segments; k++) {
        const start = k * stride;
        const center = midpoint(position, start, start + sides / 2);
        for (let j = 0; j < sides; j++) {
          vertex.fromBufferAttribute(position, start + j);
          assert.ok(Math.abs(vertex.distanceTo(center) - wireRadius) < 6e-7);
        }
        centers.push(center);
      }
      checkTurns(centers, Math.floor(segments / (2 * turns)), 2 * wireRadius);
      lengths.push(springPolylineLength(centers));
      spans.push(centers[0].distanceTo(centers.at(-1)));
      if (id === 391) {
        for (const [index, key] of [[0, 'start'], [-1, 'end']]) {
          assert.ok(wire.localToWorld(centers.at(index)).distanceTo(wire.userData[key]) < 2e-7);
        }
      }
      if (id === 400) {
        const {springFixedX} = model.root.userData.geometry;
        assert.ok(Math.abs(wire.position.x + geometry.boundingBox.max.y - springFixedX) < 1e-6);
        assert.ok(Math.abs(geometry.boundingBox.min.y) < 1e-6);
      }
    }
    assert.ok(swing(spans) > 0.14);
    // Polygonal chords approximate the analytic, constant-length helix.
    assert.ok(swing(lengths) < 0.00005 * lengths[0]);
  });
}

for (const id of [401, 416]) {
  test(id + ' winds a strip of fixed segment lengths between the arbor and moving pin', () => {
    const model = createMovementModel(catalog.movements[id - 1]);
    const b = model.root.userData.blocks;
    const strip = b.voluteSpring ?? b.spring;
    const position = strip.geometry.attributes.position;
    const count = strip.userData.sampleCount ?? position.count / 8;
    const stride = id === 401 ? 2 : 8;
    const spans = [];
    let reference;
    for (let i = 0; i <= 120; i++) {
      model.update(6 * i / 120);
      assert.equal(strip.geometry.attributes.position, position);
      const points = Array.from({length: count}, (_, j) =>
        midpoint(position, j * stride, (j + 0.5) * stride));
      reference ??= points;
      assert.ok(points[0].distanceTo(reference[0]) < 1e-7);
      for (let j = 1; j < count; j++) {
        const length = points[j].distanceTo(points[j - 1]);
        assert.ok(Math.abs(length - reference[j].distanceTo(reference[j - 1])) < 5e-7);
      }
      checkTurns(points, 45, id === 401 ? 0.075 : 0.03);
      const pin = id === 401 ? strip.userData.springState.attachment.clone().setZ(points[0].z)
        : b.springCrankEye.position.clone().sub(strip.position);
      const eyeRadius = id === 401 ? 0 : 0.13;
      assert.ok(Math.abs(points.at(-1).distanceTo(pin) - eyeRadius) < 2e-7);
      spans.push(points[0].distanceTo(pin));
    }
    assert.ok(swing(spans) > 0.01);
  });
}

for (const [id, period] of [[63, 2.685121926], [73, 8.72664626], [253, 12]]) {
  test(id + ' bends the carried leaf or spiral without changing its material length', () => {
    const model = createMovementModel(catalog.movements[id - 1]);
    const b = model.root.userData.blocks;
    const lengths = [], spans = [];
    for (let i = 0; i <= 160; i++) {
      model.update(period * i / 160);
      const points = id === 253 ? b.shockSpring.userData.currentPoints
        : (b.springLeaf ?? b.catchSpring).userData.curve.getPoints(id === 63 ? 48 : 96);
      lengths.push(springPolylineLength(points));
      spans.push(points[0].distanceTo(points.at(-1)));
    }
    assert.ok(swing(spans) > 0.01);
    // The short guided nib taper in 073 retains its baked contact profile.
    assert.ok(swing(lengths) < (id === 73 ? 0.0002 : 1e-8));
  });
}

import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector2, Vector3 } from 'three';
import { solidSurface } from './helpers/solid-surface.mjs';
import catalog from '../src/data/movements.json' with { type: 'json' };
import { loadMovementModel } from '../src/simulation/model-loader.js';

const length = (p) => p.reduce((l, v, i) => i ? l + v.distanceTo(p[i - 1]) : 0, 0);

// Recover the neutral line of the drawn strip, between its two opposite
// edges. A folded-back edge indicates a bend tighter than the stock allows.
function strip(mesh, count, stride, offset) {
  const pos = mesh.geometry.attributes.position;
  let previousA, previousB, previousCenter;
  return Array.from({ length: count }, (_, i) => {
    const a = new Vector2().fromBufferAttribute(pos, stride * i);
    const b = new Vector2().fromBufferAttribute(pos, stride * i + offset);
    const center = a.clone().lerp(b, 0.5);
    if (i) {
      const direction = center.clone().sub(previousCenter);
      assert.ok(direction.dot(a.clone().sub(previousA)) > 0);
      assert.ok(direction.dot(b.clone().sub(previousB)) > 0);
    }
    [previousA, previousB, previousCenter] = [a, b, center];
    return center;
  });
}

function faceAreas(mesh) {
  const p = mesh.geometry.attributes.position;
  const areas = [];
  for (let i = 0; i < p.count; i += 3) {
    if (p.getZ(i) !== p.getZ(i + 1) || p.getZ(i) !== p.getZ(i + 2)) continue;
    areas.push((p.getX(i + 1) - p.getX(i)) * (p.getY(i + 2) - p.getY(i))
      - (p.getY(i + 1) - p.getY(i)) * (p.getX(i + 2) - p.getX(i)));
  }
  return areas;
}

for (const id of [235, 240, 247, 251, 267, 278]) {
  test(`${id} spring bends at constant length with seated ends and no folded faces`, async () => {
    const model = await loadMovementModel(catalog.movements[id - 1]);
    const d = model.root.userData, { blocks: b, geometry: g, animationTiming } = d;
    const lengths = [];
    let first, areas, maxTravel = 0;
    for (let i = 0; i <= 120; i += 1) {
      model.update(animationTiming.authoredCyclePeriod * i / 120, 0);
      const s = d.kinematics;
      let line;
      if (id === 235) {
        line = strip(b.tappetSpring.userData.mesh, 81, 8, 4);
        const { center, radius } = g.tappetTailLobe;
        const lobe = new Vector2(...center).rotateAround(new Vector2(), g.tappetRestRelativeAngle + s.tappetDelta);
        lobe.x += g.carrierLength;
        const gap = Math.min(...line.map((p) => p.distanceTo(lobe))) - radius - b.tappetSpring.userData.radius;
        assert.ok(gap >= 0 && gap < 0.006, `tail lobe gap ${gap}`);
      } else if (id === 240 || id === 267) {
        const mesh = id === 240 ? b.sSpring : b.springs[0].userData.leaf;
        line = id === 240 ? d.sSpring240.centerline : b.springs[0].userData.centerline;
        if (id === 240) {
          const pivot = new Vector2().copy(b.springPawlStop.position);
          const cam = g.springCam.center.clone().rotateAround(pivot, s.pawls[2].angleDelta);
          const surface = line.at(-1).y + d.sSpring240.halfThickness;
          assert.ok(Math.abs(surface - (cam.y - g.springCam.radius)) < .0001);
          assert.ok(line.at(-1).x < cam.x && cam.x < line.at(-2).x);
          assert.equal(line.at(-1).y, line.at(-2).y);
        } else {
          const end = (first ?? line).at(-1).clone().rotateAround(new Vector2(), s.armPivotAngle);
          assert.ok(line.at(-1).distanceTo(end) < 1e-8);
        }
        const next = faceAreas(mesh);
        areas ??= next;
        assert.ok(next.every((area, j) => area * areas[j] > 0), 'inverted plate triangle');
      } else if (id === 247) {
        line = strip(b.detentSpring.children[0], 46, 4, 2);
        if (first) assert.ok(Math.abs(length(first.slice(-16)) - length(line.slice(-16))) < 1e-6);
      } else if (id === 251) {
        const [left, right] = b.springs;
        line = strip(right, g.springRestCenterline.length, 8, 4);
        const other = strip(left, line.length, 8, 4);
        assert.ok(line.every((p, j) => p.equals(other[j]) && p.x > 0));
        assert.equal(left.scale.x, -right.scale.x);
        assert.ok(Math.abs(line[0].x - g.springHalfThickness * g.pixelScale) < 1e-7);
        assert.ok(Math.abs(line[1].x - line[0].x) < 1e-7, 'vertical tangent at the seat');
        assert.ok(line[1].y > line[0].y);
        assert.ok(right.geometry.boundingBox.max.y < 94 * g.pixelScale, 'crossbar clearance');
      } else {
        const [left, right] = b.spring.children;
        line = strip(left, 32, 2, 128).reverse();
        const other = strip(right, 32, 2, 128);
        assert.ok(Math.abs(line[0].y - s.springContact.y) < 1e-6);
        assert.ok(Math.abs(line.at(-1).y - g.springLeftAnchor.y) < 1e-6);
        assert.ok(line.every((p, j) => Math.hypot(p.x + other[j].x, p.y - other[j].y) < 1e-6));
      }
      first ??= line.map((p) => p.clone());
      if (id !== 278) assert.ok(line[0].distanceTo(first[0]) < 1e-7);
      maxTravel = Math.max(maxTravel, first.at(-1).distanceTo(line.at(-1)));
      lengths.push(length(line));
    }
    assert.ok(maxTravel > 0.035, 'leaf must move during the cycle');
    assert.ok(Math.max(...lengths) / Math.min(...lengths) - 1 < 0.0001, 'leaf strain exceeds 0.01%');
    assert.ok(Math.abs(lengths.at(-1) - lengths[0]) < 1e-6);
  });
}

// The local snap is easy to miss in an overall length test. Check the
// actual last three intervals and the upper edge between mesh stations.
test('186 tongue springs into notch a without stretching or entering the drop', async () => {
  const model = await loadMovementModel(catalog.movements[185]);
  const d = model.root.userData, { springStrap, leverBody } = d.blocks;
  const lever = solidSurface(leverBody.geometry);
  const rest = d.strapPointsWorld(d.stateAtTime(0));
  for (let i = 0; i <= 80; i += 1) {
    model.update(9.6 + 0.5 * i / 80, 0);
    model.root.updateMatrixWorld(true);
    const curve = d.strapPointsWorld(d.kinematics);
    for (let j = rest.length - 3; j < rest.length; j += 1) {
      const change = curve[j].distanceTo(curve[j - 1]) - rest[j].distanceTo(rest[j - 1]);
      assert.ok(Math.abs(change) < 1e-9);
    }
    const toLever = leverBody.matrixWorld.clone().invert().multiply(springStrap.matrixWorld);
    const pos = springStrap.geometry.attributes.position;
    const edge = (j) => new Vector3().fromBufferAttribute(pos, 8 * j).applyMatrix4(toLever);
    let gap = Infinity;
    for (let j = rest.length - 5; j < rest.length; j += 1) {
      const a = edge(j - 1), b = edge(j);
      for (let k = 0; k <= 16; k += 1) {
        const p = a.clone().lerp(b, k / 16);
        assert.equal(lever.inside(p), false);
        gap = Math.min(gap, lever.distance(p, 0.05));
      }
    }
    assert.ok(gap < 0.003, 'tongue lost contact with the drop');
  }
});

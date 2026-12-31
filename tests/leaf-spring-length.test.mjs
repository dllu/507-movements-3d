import test from 'node:test';
import assert from 'node:assert/strict';
import { Line3, Vector3 } from 'three';
import { createAuthoredWatchRegulatorMovement as regulator } from '../src/simulation/authored-watch-regulators.js';
import { createAuthoredCompensationBalanceMovement as balance } from '../src/simulation/authored-compensation-balances.js';
import { createAuthoredRollingFrictionExperimentMovement as indicator } from '../src/simulation/authored-rolling-friction-experiments.js';
import { createAuthoredGigSawMovement as saw } from '../src/simulation/authored-gig-saws.js';
import { createAuthoredSpringReturnBellHammerMovement as bell } from '../src/simulation/authored-spring-return-bell-hammers.js';
import { springPolylineLength } from '../src/simulation/spring-length.js';

function checkChords(points, reference) {
  assert.equal(points.length, reference.length);
  for (let i = 1; i < points.length; i++) {
    const length = points[i - 1].distanceTo(points[i]);
    const original = reference[i - 1].distanceTo(reference[i]);
    assert.ok(Math.abs(length - original) < 1e-11, 'constant material length between samples');
  }
}

for (const [id, build, period] of [[318, regulator, 20], [319, balance, 8], [373, indicator, 8]]) {
  test(id + ' spiral winds by bending each turn with a fixed outer stud', () => {
    const { blocks, stateAtTime } = build({ id }).root.userData;
    const pointsAt = t => {
      const s = stateAtTime(t);
      if (id === 373) return s.springPoints;
      return blocks.springSamples.map(p => id === 318
        ? s.springPointAtArcLength(p.arcLength).position
        : s.balanceSpringPoint(p.parameter).position);
    };
    const ref = pointsAt(0);
    let travel = 0;
    for (let i = 0; i <= 240; i++) {
      const points = pointsAt(period * i / 240);
      checkChords(points, ref);
      assert.ok(points.at(-1).distanceTo(ref.at(-1)) < 1e-12);
      travel = Math.max(travel, points[0].distanceTo(ref[0]));
    }
    assert.ok(travel > 0.02, 'inner end turns with the staff');
  });
}

test('318 ribbon edges clear both moving curb pins and adjacent turns clear the stud', () => {
  const model = regulator({ id: 318 });
  const { blocks, geometry } = model.root.userData;
  const ribbon = blocks.springRibbon.geometry.attributes.position;
  const edge = new Line3(), nearest = new Vector3();
  let gap = Infinity;
  for (let i = 0; i <= 320; i++) {
    model.update(geometry.adjustmentCyclePeriod * i / 320);
    model.root.updateMatrixWorld(true);
    for (const pin of [...blocks.curbPins, blocks.fixedStudR]) {
      const center = pin.getWorldPosition(new Vector3()).setZ(0);
      for (const corner of [0, 2]) {
        // The last span is seated in the fixed stud.
        const end = pin === blocks.fixedStudR ? ribbon.count - 4 : ribbon.count;
        for (let j = corner; j + 4 < end; j += 4) {
          edge.start.fromBufferAttribute(ribbon, j).setZ(0);
          edge.end.fromBufferAttribute(ribbon, j + 4).setZ(0);
          edge.closestPointToPoint(center, true, nearest);
          gap = Math.min(gap, nearest.distanceTo(center) - pin.geometry.parameters.radiusTop);
        }
      }
    }
  }
  assert.ok(gap > 0, 'minimum ribbon to pin gap ' + gap);
});

test('319 both rims lengthen with the hot main bar as the weights draw inward', () => {
  const { stateAtTime } = balance({ id: 319 }).root.userData;
  const sample = t => {
    const state = stateAtTime(t);
    return {
      state,
      points: Array.from({ length: 97 }, (_, i) => state.armPoint(1, i / 96).position),
    };
  };
  const ref = sample(0);
  for (let i = 0; i <= 64; i++) {
    const { points, state } = sample(i / 8);
    const expansion = state.attachmentRadius / ref.state.attachmentRadius;
    for (let j = 1; j < points.length; j++) {
      const actual = points[j].distanceTo(points[j - 1]);
      const neutral = ref.points[j].distanceTo(ref.points[j - 1]);
      assert.ok(Math.abs(actual / neutral - expansion) < 0.0025);
    }
  }
  const hot = sample(2), cold = sample(6);
  assert.ok(hot.state.weightRadius < cold.state.weightRadius);
  assert.ok(springPolylineLength(hot.points) > springPolylineLength(cold.points));
});

test('392 takes up the difference in working length through the swivelling blade eye', () => {
  const model = saw({ id: 392 });
  const { blocks, geometry, stateAtTime } = model.root.userData;
  const eye = blocks.sawAssembly.userData.springAttachment;
  const strip = blocks.flexingSpring.userData.mesh;
  const vertices = strip.geometry.attributes.position;
  const point = new Vector3();
  let min = Infinity, max = 0;
  for (let i = 0; i <= 80; i++) {
    const t = 5 * i / 80;
    model.update(t);
    model.root.updateMatrixWorld(true);
    const { material } = stateAtTime(t).spring;
    assert.ok(Math.abs(material.path.getLength() - geometry.springMaterialLength) < 1e-10);
    assert.ok(material.overhang > 0.19, 'turned lip stays outside the eye');
    min = Math.min(min, material.overhang);
    max = Math.max(max, material.overhang);
    const local = eye.matrixWorld.clone().invert().multiply(strip.matrixWorld);
    let through = 0;
    for (let j = 0; j < vertices.count; j++) {
      point.fromBufferAttribute(vertices, j).applyMatrix4(local);
      if (Math.abs(point.x) > 0.085) continue;
      assert.ok(Math.abs(point.y) < 0.0385 && Math.abs(point.z) < 0.078);
      through++;
    }
    assert.ok(through > 20);
  }
  assert.ok(max - min > 0.095);
});

test('420 clamps the heel, allows slip at the hammer and stops flexing on lift-off', () => {
  const { geometry, stateAtTime } = bell({ id: 420 }).root.userData;
  const { cycleDuration, strikeTime, releaseTime, springBase, pivot, contactOffset } = geometry;
  const free = stateAtTime(releaseTime).springPoints;
  const times = Array.from({ length: 401 }, (_, i) => cycleDuration * i / 400);
  let min = Infinity, max = 0;
  for (const t of [...times, strikeTime]) {
    const s = stateAtTime(t);
    checkChords(s.springPoints, free);
    assert.ok(Math.abs(springPolylineLength(s.springPoints) - geometry.springLength) < 1e-11);
    assert.deepEqual(s.springPoints[0], springBase);
    assert.deepEqual(s.springPoints[1], free[1]);
    const c = Math.cos(s.hammerAngle), d = Math.sin(s.hammerAngle);
    const normalDistance = p => (p.x - pivot.x) * d - (p.y - pivot.y) * c;
    const gap = normalDistance(s.springTip) - contactOffset;
    assert.ok(s.springPoints.every(p => normalDistance(p) > 0.07 + 0.04));
    if (s.springOnLever) {
      assert.ok(Math.abs(gap) < 2e-12);
      const radius = (s.springTip.x - pivot.x) * c + (s.springTip.y - pivot.y) * d;
      min = Math.min(min, radius);
      max = Math.max(max, radius);
    } else {
      assert.ok(gap > 0);
      assert.deepEqual(s.springPoints, free);
    }
  }
  assert.ok(max - min > 0.40);
  assert.ok(max < 1.65, 'pad stays under the lever clear of the head');
});

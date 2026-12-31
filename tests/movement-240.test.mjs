import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector2 } from 'three';
import catalog from '../src/data/movements.json' with { type: 'json' };
import { createMovementModel } from '../src/simulation/registry.js';
import { assertReadableTiming } from './helpers/display-timing.mjs';

const movement = catalog.movements[239], model = createMovementModel(movement);
const d = model.root.userData, {geometry: g, blocks: b} = d;
const plate = (x,y) => new Vector2((x-214)*.014, (234-y)*.014);
const near = (a,b,tol = 1e-7) => assert.ok(Math.abs(a-b) < tol, a + ' vs ' + b);

test('240 places the three pivots and the folded spring over the engraved eyes', () => {
  assert.equal(d.archetype, movement.archetype);
  assert.equal(d.fidelity, 'authored');
  assert.equal(d.sourceAnimation.available, false);
  assert.equal(d.sourceReference.officialDescription, movement.description);
  assert.equal(d.sourceReference.primaryScan.illustrationPage, 60);
  assert.equal(d.simulationBackend, 'baked-mujoco');
  assert.equal(d.transmission.sourceIsComparisonPlate, true);
  assert.equal(d.transmission.alternativesSimultaneouslyLoaded, true);
  assertReadableTiming(d.animationTiming);
  const pins = [b.hookGravityStopPivot, b.straightGravityStopPivot, b.springPawlStopPivot, b.sSpringAnchorPin];
  const positions = [[54,241], [476,144], [214,386], [255,455]];
  for (const [i,pin] of pins.entries()) {
    assert.equal(pin.parent, model.root);
    near(plate(...positions[i]).distanceTo(pin.position), 0);
    assert.equal(pin.position.z, 0);
  }
  const tips = [[139,140],[271,129],[238,348]];
  for (const [i,stop] of d.stateAtTime(0).pawls.entries()) {
    // Equal pitch shifts the three corners by up to twelve engraving pixels.
    assert.ok(stop.nosePoint.distanceTo(plate(...tips[i])) < 12*.014);
  }
});

test('240 uses twenty shallow teeth with the short face leaning back from the radius', () => {
  assert.equal(b.wheel.userData.teeth, 20);
  const profile = g.localProfilePoints;
  assert.equal(profile.length, 60);
  const pos = b.wheelBody.geometry.attributes.position;
  const actual = Array.from({length:pos.count}, (_,i) => new Vector2().fromBufferAttribute(pos,i));
  for (let i = 0; i < profile.length; i += 3) {
    const [root, first, last] = profile.slice(i,i+3), next = profile[(i+3)%60];
    near(root.length(), 120*.014);
    near(first.length(), 134.6*.014);
    near(last.length(), first.length());
    for (const p of [root, first, last]) assert.ok(actual.some(v => v.distanceTo(p) < 1e-7));
    near(root.angleTo(next), Math.PI/10);
    assert.ok(root.cross(first) < 0 && root.cross(last) < 0 && first.cross(last) > 0);
    assert.ok(root.angleTo(first) > .02 && root.angleTo(first) < .035);
    assert.ok(last.distanceTo(next) > 2.5 * root.distanceTo(first));
  }
});

test('240 advances one tooth, unloads onto the stops and closes a turn in twenty steps', () => {
  const start = d.stateAtTime(0), pitch = Math.PI/10;
  near(start.wheelAngle, 0, 1e-5);
  for (let n = -20; n <= 20; n++) {
    const state = d.stateAtCycleCoordinate(n);
    near(state.wheelAngle-start.wheelAngle, n*pitch, 1e-12);
    assert.deepEqual(state.pawls, start.pawls);
    near(state.wheelAngularSpeed, 0, 1e-5);
  }
  assert.ok(d.stateAtTime(.6).wheelAngularSpeed > .5);
  assert.ok(d.stateAtTime(1.14).wheelAngle > pitch && d.stateAtTime(1.14).wheelAngle < 1.4*pitch);
  assert.ok(d.stateAtTime(1.35).wheelAngularSpeed < -.2);
  near(d.stateAtTime(1.8).wheelAngle, pitch, 1e-5);
  const max = [0,0,0];
  let last = start;
  for (let j = 1; j <= 8192; j++) {
    const state = d.stateAtCycleCoordinate(j/8192);
    state.pawls.forEach(({angleDelta}, i) => {
      const lift = angleDelta * g.stopDefinitions[i].liftSign;
      assert.ok(lift > -.0001);
      assert.ok(Math.abs(angleDelta-last.pawls[i].angleDelta) < .001);
      max[i] = Math.max(max[i], lift);
    });
    last = state;
  }
  assert.ok(max[0] > .12 && max[1] > .07 && max[2] > .49);
});

test('240 binds all four hinges and preserves their velocities across playback and seeking', () => {
  const h = 1e-7;
  const angles = s => [s.wheelAngle, ...s.pawls.map(p => p.angleDelta)];
  for (let j = -100; j < 360; j++) {
    const t = j * .00713;
    const a = angles(d.stateAtTime(t-h)), b0 = angles(d.stateAtTime(t+h)), s = d.stateAtTime(t);
    const speeds = [s.wheelAngularSpeed, ...s.pawls.map(p => p.angularSpeed)];
    speeds.forEach((v,i) => near((b0[i]-a[i])/(2*h), v, .0001));
  }
  for (const t of [0, .74, 1.12, 1.65, .5, 28, 40, 0]) {
    model.update(t,0);
    const s = d.kinematics;
    near(b.wheel.userData.rotor.rotation.z, s.wheelAngle);
    d.workingParts.stops.forEach(({group}, i) => {
      near(group.rotation.z, s.pawls[i].angleDelta);
      near(g.stopDefinitions[i].pivot.distanceTo(group.position), 0);
    });
  }
});

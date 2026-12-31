import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { createAuthoredLiftPumpMovement as lift } from '../src/simulation/authored-lift-pumps.js';
import { createAuthoredForcePumpMovement as force } from '../src/simulation/authored-force-pumps.js';
import { createAuthoredDiaphragmPumpMovement as diaphragm } from '../src/simulation/authored-diaphragm-pumps.js';
import { createAuthoredBoatDetacherMovement as boat } from '../src/simulation/authored-boat-detachers.js';
import { disposeObject3D } from '../src/simulation/dispose-model.js';
import { solidSurface } from './helpers/solid-surface.mjs';

for (const [id, create, tip] of [
  [448, lift, [2.615, -1]],
  [450, force, [3.65, -2.12]],
  [451, force, [3.58, -2.52]],
  [454, diaphragm, [-1.80, -1.95]],
]) test(`${id} curved handle has two bored joints and a closed grip below the fulcrum`, () => {
  const model = create({ id });
  try {
    model.update(0);
    const { blocks, geometry } = model.root.userData;
    const { lever } = blocks;
    const bar = solidSurface(lever.children[0].geometry);
    const rodX = id === 448 ? -geometry.leftLeverRadius : geometry.leverRodPinRadius ?? geometry.leverPinRadius;
    for (const x of [0, rodX]) {
      const pin = new Vector3(x, 0, 0);
      assert.ok(bar.signedDistance(pin) > .06, 'open pin bore');
      const radius = id === 454 ? (x === 0 ? .25 : .17) : .124;
      for (let i = 0; i < 24; i++) {
        const a = i * Math.PI / 12;
        assert.ok(bar.inside(new Vector3(x + radius * Math.cos(a), radius * Math.sin(a), 0)),
          'material encircles pin');
      }
    }
    const end = new Vector3(...tip, 0);
    assert.ok(bar.signedDistance(end) < -.055, 'grip is solid');
    assert.ok(end.applyQuaternion(lever.quaternion).y < -1.25, 'opening drop');
  } finally {
    disposeObject3D(model.root);
  }
});

test('492 bent lever follows the two changes in slope down to the rope eye', () => {
  const model = boat({ id: 492 });
  try {
    const arm = solidSurface(model.root.userData.blocks.leverBody.geometry);
    // Interior and exterior probes read from the visible plate boundaries.
    const at = (x, y) => new Vector3((x - 247) / 60, (238 - y) / 60, 0);
    for (const [x, y] of [[293, 274], [310, 300], [319, 337], [324, 365], [334, 390], [345, 409]]) {
      assert.ok(arm.inside(at(x, y)), `centre of arm at ${x}, ${y}`);
      for (const dx of [-17, 17]) assert.ok(!arm.inside(at(x + dx, y)), `arm edge at ${x}, ${y}`);
    }
  } finally {
    disposeObject3D(model.root);
  }
});

import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createAuthoredPersianIrrigationWheelMovement as persian } from '../src/simulation/authored-persian-irrigation-wheels.js';
import { createAuthoredEisachPotWheelMovement as pots } from '../src/simulation/authored-eisach-pot-wheels.js';
import { createAuthoredStreamDrivenArchimedesScrewMovement as screw } from '../src/simulation/authored-stream-driven-archimedes-screws.js';
import { createAuthoredReciprocatingWellLiftMovement as well } from '../src/simulation/authored-reciprocating-well-lifts.js';
import { createAuthoredChainPumpMovement as chain } from '../src/simulation/authored-chain-pumps.js';
import { disposeObject3D } from '../src/simulation/dispose-model.js';
import { solidSurface } from './helpers/solid-surface.mjs';

function sample(create, id, check) {
  const model = create({id});
  const { blocks, geometry, stateAtTime } = model.root.userData;
  try {
    for (let i = 0; i <= 128; i++) {
      const t = (geometry.cycleDuration ?? geometry.shaftRevolutionDuration) * i / 128;
      model.update(t);
      model.root.updateMatrixWorld(true);
      check(blocks, geometry, stateAtTime(t), i);
    }
  } finally { disposeObject3D(model.root); }
}

test('443 visible water lies between the faces of the actual rotating helical thread', () => {
  const p = new THREE.Vector3();
  sample(screw, 443, (b, g) => {
    const flight = b.helicalFlight.geometry.userData.thread;
    for (const pocket of b.waterPockets) {
      if (!pocket.visible) continue;
      const toRotor = b.rotor.matrixWorld.clone().invert().multiply(pocket.matrixWorld);
      const pos = pocket.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        p.fromBufferAttribute(pos, i).applyMatrix4(toRotor);
        const radius = Math.hypot(p.x, p.z);
        assert.ok(radius >= flight.inner && radius <= flight.outer);
        assert.ok(p.y >= flight.low && p.y <= flight.high);
        const offset = p.y - flight.phase - flight.lead * Math.atan2(-p.z, p.x);
        const gap = Math.abs(offset - g.screwPitch * Math.round(offset / g.screwPitch));
        assert.ok(gap > flight.width / 2, 'water crosses the rising blade');
      }
    }
  });
});

test('442 each discharging sheet begins in its slot and ends inside the raised trough', () => {
  sample(pots, 442, b => {
    b.dischargeStreams.forEach((stream, i) => {
      if (!stream.visible) return;
      const origin = b.pots[i].worldToLocal(stream.path.points[0].clone());
      assert.ok(Math.abs(origin.x) < 1e-6 && Math.abs(origin.y + 0.091) < 0.002);
      const end = b.dischargeTrough.worldToLocal(stream.path.points.at(-1).clone());
      assert.ok(Math.abs(end.z) < 0.37 && Math.abs(end.y - 0.18) < 1e-6);
    });
  });
});

for (const [create, id] of [[persian, 441], [well, 459]]) {
  test(id + ' suspended buckets keep round level loads inside their tapered walls', () => {
    let seen = 0;
    sample(create, id, (b, g, state) => {
      const loads = id === 441 ? b.bucketWaters : [b.leftBucket.water, b.rightBucket.water];
      const [base, rim, r0, r1] = id === 441
        ? [-0.64, -0.14, 0.20, 0.27]
        : [-g.bucketHandleRise - g.bucketHeight, -g.bucketHandleRise, g.bucketRadius * 0.76 - 0.03, g.bucketRadius - 0.03];
      for (const [index, water] of loads.entries()) {
        if (id === 459 && (index ? state.rightWaterFractionRate : state.leftWaterFractionRate) > 0) {
          const lipY = water.parent.position.y + rim;
          assert.ok(lipY < b.wellWater.position.y, 'closed bucket needs to fill through its mouth');
        }
        if (!water.visible) continue;
        seen++;
        const pos = water.geometry.attributes.position;
        const p = new THREE.Vector3();
        for (let i = 0; i < pos.count; i++) {
          p.fromBufferAttribute(pos, i).applyMatrix4(water.matrix);
          const radius = r0 + (r1 - r0) * (p.y - base) / (rim - base);
          assert.ok(Math.hypot(p.x, p.z) < radius);
          assert.ok(p.y > base && p.y < rim);
          if (i >= pos.count / 2) assert.equal(pos.getY(i), pos.getY(pos.count - 1));
        }
      }
    });
    assert.ok(seen > 0);
  });
}

test('462 pool excludes the bank and riser plugs end at successive sealing disks', () => {
  sample(chain, 462, (b, g, state, frame) => {
    if (!frame) {
      const pool = solidSurface(b.reservoir.geometry);
      assert.ok(!pool.inside(new THREE.Vector3(-2.5, -0.2, 0)));
      assert.ok(pool.inside(new THREE.Vector3(-2.5, -0.2, -0.6)));
      assert.ok(pool.inside(new THREE.Vector3(-1.5, -0.2, 0)));
    }
    const plugs = b.waterPlugs.filter(o => o.visible);
    assert.ok(plugs.length >= 2);
    for (let i = 1; i < plugs.length; i++) {
      const top = plugs[i - 1].position.y + plugs[i - 1].scale.y / 2;
      const base = plugs[i].position.y - plugs[i].scale.y / 2;
      assert.ok(Math.abs(base - top - g.diskThickness) < 1e-8);
      assert.ok(state.carrierStates.some(c => c.hasSealingDisk &&
        Math.abs(c.position.y - (top + base) / 2) < 1e-8 && c.position.x === g.leftLegX));
    }
  });
});

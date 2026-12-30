import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createAuthoredWaterBucketReciprocatorMovement as reciprocator } from '../src/simulation/authored-water-bucket-reciprocators.js';
import { createAuthoredTippingWaterMeterMovement as meter } from '../src/simulation/authored-tipping-water-meters.js';
import { createAuthoredPersianIrrigationWheelMovement as persian } from '../src/simulation/authored-persian-irrigation-wheels.js';
import { createAuthoredEisachPotWheelMovement as pots } from '../src/simulation/authored-eisach-pot-wheels.js';
import { createAuthoredStreamDrivenArchimedesScrewMovement as screw } from '../src/simulation/authored-stream-driven-archimedes-screws.js';
import { createAuthoredCounterbalancedWellSweepMovement as sweep } from '../src/simulation/authored-counterbalanced-well-sweeps.js';
import { createAuthoredTwoBucketWellPulleyMovement as pulley } from '../src/simulation/authored-two-bucket-well-pulleys.js';
import { createAuthoredReciprocatingWellLiftMovement as lift } from '../src/simulation/authored-reciprocating-well-lifts.js';
import { createAuthoredBailingScoopMovement as scoop } from '../src/simulation/authored-bailing-scoops.js';
import { disposeObject3D } from '../src/simulation/dispose-model.js';

function sample(create, id, count, check) {
  const model = create({id});
  const {geometry, blocks, stateAtTime} = model.root.userData;
  try {
    for (let i = 0; i <= count; i++) {
      const time = (geometry.cycleDuration ?? geometry.shaftRevolutionDuration) * i/count;
      model.update(time);
      model.root.updateMatrixWorld(true);
      check(blocks, geometry, stateAtTime(time), i);
    }
  } finally { disposeObject3D(model.root); }
}

function descending(stream) {
  const points = stream.path.points;
  for (let i = 1; i < points.length; ++i) {
    assert.ok(points[i].y < points[i-1].y, stream.userData.role + ' runs downhill');
  }
}

test('439 the running rectangular feed and its fall share the open lip', () => {
  sample(reciprocator, 439, 24, ({flume, fallingWater, bucket}) => {
    assert.ok(fallingWater.options.rectangular);
    const lip = flume.localToWorld(new THREE.Vector3(-1.65, -.015, 0));
    const index = fallingWater.path.points.findIndex(p => p.distanceTo(lip) < 1e-6);
    assert.ok(index > 0 && index < fallingWater.path.points.length - 1);
    assert.deepEqual(fallingWater.sectionAt(index), [.183, .048]);
    descending(fallingWater);
    const end = bucket.worldToLocal(fallingWater.path.points.at(-1).clone());
    assert.ok(end.x > .22 && Math.hypot(end.x, end.z) < .45, 'clears valve disk inside pail');
  });
});

test('440 each compartment holds the measure through level and spills only downhill', () => {
  let spills = 0;
  sample(meter, 440, 260, (b, g, state) => {
    assert.ok(b.fallingWater.options.rectangular);
    for (const [sign, spill] of [[1,b.rightSpill],[-1,b.leftSpill]]) {
      if (!spill.visible) continue;
      assert.ok(spill.options.rectangular && sign * state.troughAngle < 0);
      descending(spill);
      spills++;
    }
  });
  assert.ok(spills > 20);

  // Straddle the phase at which the previous first-contact rule
  // instantaneously retracted the whole inlet to the divider.
  const model = meter({id: 440});
  try {
    const {geometry: g, blocks: b} = model.root.userData;
    const at = phase => {
      model.update(phase * g.cycleDuration);
      return b.fallingWater.path.points.at(-1).clone();
    };
    assert.ok(at(.92504).distanceTo(at(.92505)) < .005);
  } finally { disposeObject3D(model.root); }
});

test('441 and 442 flood on entry and leave the bottom full', () => {
  let flowing = 0, immersed = 0;
  sample(persian, 441, 96, (b, g, state) => {
    state.bucketStates.forEach((bucket, i) => {
      if (bucket.pivotPosition.y < g.streamSurfaceY - .5) {
        assert.equal(bucket.bucketFill, 1);
        immersed++;
      }
      if (bucket.worldAngle > g.dumpPeakAngle && bucket.worldAngle < g.trip.end) {
        assert.equal(bucket.bucketFill, 0);
        assert.ok(!b.bucketWaters[i].visible);
      }
      if (b.bucketSpills[i].visible) {
        descending(b.bucketSpills[i]);
        flowing++;
      }
    });
  });
  assert.ok(flowing > 5 && immersed > 5);
  flowing = immersed = 0;
  sample(pots, 442, 96, (b, g, state) => {
    assert.ok(b.troughWater.options.rectangular);
    state.potStates.forEach((pot, i) => {
      if (Math.abs(pot.worldAngle - 1.5 * Math.PI) < .18) {
        assert.equal(pot.potFill, 1);
        immersed++;
      }
      if (b.dischargeStreams[i].visible) {
        descending(b.dischargeStreams[i]);
        flowing++;
      }
    });
  });
  assert.ok(flowing > 5 && immersed > 5);
});

test('443 jet begins flush with the bore and clears the rolled ring on its way into a descending trough', () => {
  sample(screw, 443, 1, (b, g) => {
    descending(b.upperDischarge);
    const p = b.upperDischarge.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const point = b.screwAssembly.worldToLocal(new THREE.Vector3().fromBufferAttribute(p, i));
      const y = point.y - g.screwLength/2;
      if (i < b.upperDischarge.ringSize) assert.ok(Math.abs(y) < 1e-6);
      assert.ok(Math.hypot(Math.hypot(point.x, point.z) - .68, y) > .055);
    }
    const at = point => b.troughWater.localToWorld(point.clone()).y;
    assert.ok(at(b.troughWater.path.points[0]) > at(b.troughWater.path.points.at(-1)));
  });
});

for (const [id, factory] of [[457,sweep],[458,pulley]]) {
  test(id + ' well water closes in front of the submerged bucket and the pour starts downhill', () => {
    let flowing = 0;
    sample(factory, id, 100, b => {
      b.wellWater.geometry.computeBoundingBox();
      assert.ok(Math.abs(b.wellWater.geometry.boundingBox.max.z - .46) < 1e-6);
      b.wellWater.parent.traverse(object => {
        if (object.userData.role !== 'water-poured-from-tipped-bucket' || !object.visible) return;
        descending(object);
        flowing++;
      });
    });
    assert.ok(flowing > 1);
  });
}

test('459 both buckets pivot about the ears and reach a dry return before righting', () => {
  let flowing = 0;
  sample(lift, 459, 140, (b, g, state) => {
    for (const side of ['left','right']) {
      const bucket = b[side + 'Bucket'];
      const angle = state[side + 'BucketTilt'];
      const bail = bucket.handle.getWorldPosition(new THREE.Vector3());
      assert.ok(Math.abs(bail.y - state[side + 'BailY']) < 1e-6);
      if (Math.abs(angle) > 1.48) assert.ok(!bucket.water.visible);
      const pour = bucket.bucket.parent.children.find(o =>
        o.userData.role === side + '-tipped-bucket-pouring-into-trough');
      if (!pour.visible) continue;
      assert.ok(bucket.water.visible);
      const surface = new THREE.Box3().setFromObject(bucket.water, true).max.y;
      assert.ok(Math.abs(surface - pour.path.points[0].y) < 1e-6);
      descending(pour);
      const impact = b[side + 'Trough'].worldToLocal(pour.path.points.at(-1).clone());
      assert.ok(Math.abs(impact.x) < .56 && Math.abs(impact.y) < .02);
      flowing++;
    }
  });
  assert.ok(flowing > 4);
});

test('460 the lifted measure is conserved through rotation and runs downhill under the trunnion', () => {
  let flowing = 0;
  const a = new THREE.Vector3(), c = a.clone(), d = a.clone();
  sample(scoop, 460, 200, (b, g, state) => {
    if (b.scoopWater.visible) {
      const {attributes: {position: p}, drawRange: {count}} = b.scoopWater.geometry;
      assert.ok(count <= p.count);
      let volume = 0;
      for (let j = 0; j < count; j += 3) {
        a.fromBufferAttribute(p,j);
        c.fromBufferAttribute(p,j+1);
        d.fromBufferAttribute(p,j+2);
        volume += a.dot(c.cross(d))/6;
      }
      assert.ok(Math.abs(volume / (.665 * .692) - state.waterFraction) < 1e-5);
    }
    if (!b.dischargeStream.visible) return;
    descending(b.dischargeStream);
    const sections = b.dischargeStream.geometry.attributes.position;
    for (let i = 0; i < sections.count; i++) {
      const point = b.scoop.worldToLocal(a.fromBufferAttribute(sections, i));
      assert.ok(Math.hypot(point.x, point.y) > .16 && Math.abs(point.z) < .35);
    }
    flowing++;
  });
  assert.ok(flowing > 10);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createAuthoredDoubleStrokeSlotMovement } from '../src/simulation/authored-double-stroke-slots.js';
import { createAuthoredSlottedTraverseMovement } from '../src/simulation/authored-slotted-traverses.js';
import { createAuthoredUniformGrooveCrossheadMovement } from '../src/simulation/authored-uniform-groove-crossheads.js';
import { disposeObject3D } from '../src/simulation/dispose-model.js';
const bounds = object => new THREE.Box3().setFromObject(object, true);
const ray = new THREE.Raycaster();
function insideRing(ring, x, y) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function inMaterial(polygons, x, y) {
  return polygons.some(([outer, ...holes]) => insideRing(outer, x, y) && !holes.some((hole) => insideRing(hole, x, y)));
}

function clearsPin(pin, members, radius = pin.geometry.parameters.radiusTop) {
  const center = pin.getWorldPosition(new THREE.Vector3());
  for (let i = 0; i < 16; i += 1) {
    ray.set(new THREE.Vector3(center.x + radius * Math.cos(i * Math.PI / 8),
      center.y + radius * Math.sin(i * Math.PI / 8), 10), new THREE.Vector3(0, 0, -1));
    for (const member of members) assert.equal(ray.intersectObject(member, true).length, 0,
      `${pin.userData.role} clears ${member.userData.role}`);
  }
}

test('348: both finite shoes clear the cross-slot walls and engage the disk depth', () => {
  const { root, update } = createAuthoredDoubleStrokeSlotMovement({ id: 348 });
  const b = root.userData.blocks;
  for (let sample = 0; sample <= 128; sample += 1) {
    update(4 * sample / 128); root.updateMatrixWorld(true);
    const disk = bounds(b.slottedDisk);
    const rod = bounds(b.rodBody), bearing = bounds(b.shaftBearing);
    const gap = rod.min.z - disk.max.z;
    assert.ok(gap > .015 && gap < .02, 'rod passes just in front of the disk');
    const projection = bearing.min.z - bounds(b.inputShaft).min.z;
    assert.ok(projection > .03 && projection < .05, 'short shaft end past bearing');
    for (const slide of [b.primarySlide, b.secondarySlide]) {
      const box = bounds(slide.block);
      assert.ok(box.min.z > disk.min.z && box.max.z < disk.max.z);
      assert.ok(bounds(b.inputShaft).max.z < box.min.z);
      const floorZ = b.slottedDisk.userData.slotFloorZ + b.diskAssembly.position.z;
      assert.ok(floorZ < box.min.z);
      const { width, height } = slide.block.geometry.parameters;
      for (const x of [-width / 2, 0, width / 2]) for (const y of [-height / 2, 0, height / 2]) {
        const point = new THREE.Vector3(x, y, 0).applyMatrix4(slide.block.matrixWorld);
        ray.set(new THREE.Vector3(point.x, point.y, 10), new THREE.Vector3(0, 0, -1));
        // Nothing of disk A lies over the shoe: the first hit is the groove floor.
        for (const hit of ray.intersectObject(b.slottedDisk, true)) assert.ok(hit.point.z <= floorZ + 1e-6);
      }
      const pin = bounds(slide.pivotPin);
      assert.ok(pin.min.z > box.min.z && pin.min.z < box.max.z);
      assert.ok(pin.max.z > rod.max.z && pin.max.z - rod.max.z < .03);
      clearsPin(slide.pivotPin, [b.rodBody, b.rodLowerCap]);
    }
    const pin = bounds(b.guideRoller), guides = b.guideRails.map(bounds);
    assert.ok(pin.min.x > guides[0].max.x && pin.max.x < guides[1].min.x);
    assert.ok(pin.min.z <= guides[0].min.z && pin.max.z >= guides[0].max.z);
  }
  disposeObject3D(root);
});

test('350: all three real pins clear the lever and central joint solids over a full traverse', () => {
  const { root, update } = createAuthoredSlottedTraverseMovement({ id: 350 });
  const b = root.userData.blocks;
  const lever = [b.upperSlottedEnd, b.lowerSlottedEnd, b.upperNeck, b.lowerNeck, b.centerBoss];
  for (let sample = 0; sample <= 128; sample += 1) {
    update(4 * sample / 128); root.updateMatrixWorld(true);
    clearsPin(b.fixedPinO, lever);
    clearsPin(b.movingPinD, lever);
    clearsPin(b.centralJointPin, [...lever, b.outputJointBoss]);
    const pin = bounds(b.centralJointPin);
    for (const member of [b.centerBoss, b.outputJointBoss]) {
      const box = bounds(member);
      assert.ok(pin.min.z < box.min.z && pin.max.z > box.max.z);
    }
  }
  disposeObject3D(root);
});

test('350: input shoe and output bar are inside their guides without solid overlap', () => {
  const { root, update } = createAuthoredSlottedTraverseMovement({ id: 350 });
  const b = root.userData.blocks;
  for (let sample = 0; sample <= 64; sample += 1) {
    update(4 * sample / 64); root.updateMatrixWorld(true);
    // D's bored shoe rides on one plain round rod along Brown's dotted line;
    // the rod runs through the shoe over the whole stroke and D is seated in
    // the shoe's front face, clear of the rod.
    const shoe = bounds(b.inputShoe), rod = bounds(b.inputGuideRail), pinD = bounds(b.movingPinD);
    assert.ok(rod.min.x < shoe.min.x && rod.max.x > shoe.max.x);
    assert.ok(shoe.min.y < rod.min.y && shoe.max.y > rod.max.y);
    assert.ok(shoe.min.z < rod.min.z && shoe.max.z > rod.max.z);
    assert.ok(pinD.min.z > rod.max.z && pinD.min.z < shoe.max.z);
    // p96: guides a, a carry the rod's ends: each upright continues down in
    // a flat L plate behind the shoe, and a lug closes over the rod end
    // beyond the shoe's travel.
    b.inputRodHangers.forEach(({ hanger, lug }, index) => {
      const h = bounds(hanger), l = bounds(lug), up = bounds(b.outputGuideAssemblies[index].upright);
      assert.ok(Math.abs(h.max.y - up.min.y) < 1e-6 && h.min.z >= up.min.z - 1e-6);
      assert.ok(h.max.z < shoe.min.z && Math.abs(l.min.z - h.max.z) < 1e-6);
      assert.ok(l.min.x > shoe.max.x || l.max.x < shoe.min.x);
      assert.ok(l.min.x < (index === 0 ? rod.min.x : rod.max.x) && l.max.x > (index === 0 ? rod.min.x : rod.max.x));
      assert.ok(l.min.y < rod.min.y && l.max.y > rod.max.y && l.max.z > rod.max.z);
    });
    const bar = bounds(b.outputRail);
    for (const guide of b.outputGuideAssemblies) {
      const lips = guide.lips.map(bounds);
      assert.ok(bar.min.y > lips[0].max.y && bar.max.y < lips[1].min.y);
      assert.ok(bar.min.z > lips[0].min.z && bar.max.z < lips[0].max.z);
      assert.ok(bounds(guide.upright).max.z < bar.min.z);
    }
  }
  disposeObject3D(root);
});

test('354: finite wrist clears the actual milled groove including both reversal pockets', () => {
  const { root, update } = createAuthoredUniformGrooveCrossheadMovement({ id: 354 });
  const b = root.userData.blocks;
  assert.ok(b.yokeBody.geometry.userData.plate.polygons.length > 1,
    'the endless through-groove separates its inner island from the outer land');
  const g = root.userData.geometry;
  const times = Array.from({ length: 513 }, (_, sample) => 8 * sample / 512);
  times.push(-g.sourcePoseAngle / g.inputAngularSpeed,
    (Math.PI - g.sourcePoseAngle) / g.inputAngularSpeed);
  for (const time of times) {
    update(time); root.updateMatrixWorld(true);
    // The groove is blind (pass 90): the wrist's circle must lie in the
    // milled layer's groove, clear of its material, and reach into it.
    const radius = b.crankWrist.geometry.parameters.radiusTop;
    const centre = b.yokeBody.worldToLocal(b.crankWrist.getWorldPosition(new THREE.Vector3()));
    const polygons = b.yokeBody.geometry.userData.plate.polygons;
    for (let i = 0; i < 16; i += 1) {
      const x = centre.x + radius * Math.cos(i * Math.PI / 8), y = centre.y + radius * Math.sin(i * Math.PI / 8);
      assert.ok(!inMaterial(polygons, x, y), 'the wrist clears the milled groove walls');
    }
    const pin = bounds(b.crankWrist), yoke = bounds(b.yokeBody);
    assert.ok(pin.min.z < yoke.min.z && pin.max.z > yoke.min.z, 'the wrist enters the groove from the disk side');
  }
  disposeObject3D(root);
});

test('354: continuous output stems clear the crank disk and occupy their guide depth', () => {
  const { root, update } = createAuthoredUniformGrooveCrossheadMovement({ id: 354 });
  const b = root.userData.blocks;
  for (let sample = 0; sample <= 64; sample += 1) {
    update(8 * sample / 64); root.updateMatrixWorld(true);
    const yoke = bounds(b.yokeBody);
    for (const stem of [b.lowerStem, b.upperStem]) {
      const solid = bounds(stem);
      assert.ok(solid.min.z < yoke.max.z && solid.max.z > yoke.min.z);
      for (const crank of [b.diskBody, b.inputShaft, b.shaftHub, b.hubFace]) {
        assert.ok(bounds(crank).max.z < solid.min.z);
      }
      const side = stem === b.lowerStem ? -1 : 1;
      for (const cheek of b.guideCheeks.filter(part => part.userData.sideY === side)) {
        const guide = bounds(cheek);
        assert.ok(guide.min.z < solid.min.z && guide.max.z > solid.max.z);
        assert.ok(solid.min.y < guide.min.y && solid.max.y > guide.max.y);
      }
    }
  }
  disposeObject3D(root);
});

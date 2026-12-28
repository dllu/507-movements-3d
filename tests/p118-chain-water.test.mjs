import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createAuthoredChainPumpMovement as chain } from '../src/simulation/authored-chain-pumps.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} vs ${b}`);
const box = mesh => new THREE.Box3().setFromObject(mesh, true);
// Raycasts honour the actual winding, draw range and world transforms.
function vertical(mesh, x, z, up = false) {
  const ray = new THREE.Raycaster(
    new THREE.Vector3(x, up ? -4 : 4, z), new THREE.Vector3(0, up ? 1 : -1, 0),
  );
  return ray.intersectObject(mesh, false);
}

test('462 every plug has the same cut face, shading and open joints through reindexing', () => {
  const m = chain({id: 462}), {blocks: b, geometry: g} = m.root.userData;
  const {reservoir, waterPlugs: plugs, deliveryStreams: [sheet]} = b;
  const x = g.leftLegX, level = box(sheet).max.y;
  near(box(b.cylinder).max.z, 0);
  near(box(b.cylinder).min.z, -g.cylinderInnerRadius - 0.06);
  for (const plug of plugs) {
    assert.equal(plug.material, plugs[0].material);
    assert.equal(plug.material.side, THREE.FrontSide);
    assert.equal(plug.material.clippingPlanes, null);
    assert.equal(plug.castShadow || plug.receiveShadow, false);
    const bounds = box(plug);
    near(bounds.max.z, 0);
    near(bounds.min.z, -g.cylinderInnerRadius);
  }
  // The sectioned riser wall occupies a recess in the pool. There is no
  // extra horizontal water face across the submerged intake.
  near(vertical(reservoir, x, -0.31)[0].point.y, g.cylinderBottomY);
  near(vertical(reservoir, x, -0.36)[0].point.y, g.reservoirSurfaceY);
  assert.equal(vertical(reservoir, x, -0.1).length, 0);
  assert.equal(vertical(sheet, x, -0.1, true).length, 0);

  const openings = [g.reservoirSurfaceY, g.cylinderTopY, level], blocked = new Set();
  for (let frame = 0; frame <= 128; frame++) {
    m.update(frame * g.cycleDuration / 128);
    m.root.updateMatrixWorld(true);
    const disks = b.carriers.filter(c => c.disk && c.carrier.position.x === x);
    const clear = y => !disks.some(c => Math.abs(c.carrier.position.y - y) <= g.diskThickness / 2);
    const visible = plugs.filter(plug => plug.visible);
    for (const plug of visible) {
      const y = plug.position.y;
      const ray = new THREE.Raycaster(new THREE.Vector3(x + 0.11, y, 1), new THREE.Vector3(0, 0, -1));
      const hits = ray.intersectObject(plug, false);
      assert.equal(hits.length, 1);
      near(hits[0].point.z, 0);
      near(hits[0].normal.z, 1);
      for (const disk of disks) {
        assert.ok(Math.abs(disk.carrier.position.y - y) >= (g.diskThickness + plug.scale.y) / 2 - 1e-7);
      }
    }
    if (clear(g.reservoirSurfaceY)) {
      near(box(visible[0]).min.y, g.reservoirSurfaceY);
      assert.equal(vertical(visible[0], x, -0.1, true).length, 0);
    }
    if (clear(g.cylinderTopY)) {
      near(box(visible.at(-1)).max.y, g.cylinderTopY);
      assert.equal(vertical(visible.at(-1), x, -0.1).length, 0);
    }
    // Only the disk footprint disappears, including the rear half of
    // the exposed outlet. The clearance annulus remains wet.
    for (const y of openings) {
      const mesh = y === g.reservoirSurfaceY ? reservoir : sheet;
      const up = y === g.cylinderTopY;
      if (!clear(y)) blocked.add(y);
      for (const z of y === level ? [-0.13, 0.13] : [0.13]) {
        const hits = vertical(mesh, x + 0.103, z, up);
        assert.equal(hits.length, Number(clear(y)));
        if (hits.length) near(hits[0].point.y, y);
      }
      near(vertical(mesh, x + 0.01, 0.276, up)[0].point.y, y);
    }
  }
  assert.equal(blocked.size, 3);
});

test('462 one textured sheet fits the trough, spreads over the lip and runs along the bank', () => {
  const m = chain({id: 462}), {blocks: b, geometry: g} = m.root.userData;
  assert.equal(b.deliveryStreams.length, 1);
  const [sheet] = b.deliveryStreams, [plate, left, right] = b.dischargeTrough.children;
  const floor = box(plate), bank = box(b.flume), level = box(sheet).max.y;
  near(floor.min.y, box(b.cylinder).max.y);
  near(floor.min.y, bank.max.y);
  for (const rail of [left, right]) {
    const bounds = box(rail);
    assert.ok(bounds.max.y > level);
    near(Math.min(Math.abs(bounds.min.z), Math.abs(bounds.max.z)), floor.max.z);
  }
  // A radial envelope excludes the upper wheel cheeks from the raised
  // right end wall for all angles, even the tips between sampled poses.
  const cheek = b.topWheel.workingParts[0].geometry.attributes.position;
  const end = b.dischargeTrough.children.find(c => c.userData.role === 'closed-right-end-of-riser-spout');
  const distance = box(end).distanceToPoint(g.topWheelCenter);
  for (let i = 0; i < cheek.count; i++) {
    assert.ok(Math.hypot(cheek.getX(i), cheek.getY(i)) < distance);
  }
  const position = sheet.geometry.attributes.position;
  for (const z of [-0.35, 0.073, 0.35]) {
    let last;
    for (let i = 0; i <= 224; i++) {
      const x = -0.92 - i * 0.0114;
      const top = vertical(sheet, x, z), bottom = vertical(sheet, x, z, true);
      assert.equal(top.length, 1);
      assert.equal(bottom.length, 1);
      const point = top[0].point, low = bottom[0].point.y;
      if (x > floor.min.x) {
        near(point.y, level);
        near(low, floor.max.y);
      } else {
        assert.ok(low >= bank.max.y - 1e-6);
        if (x < -2.5) near(low, bank.max.y);
      }
      assert.ok(point.y - low > 0.065);
      if (last) {
        assert.ok(last.point.y >= point.y - 1e-6 && last.point.y - point.y < 0.008);
        assert.ok(last.uv.y < top[0].uv.y && top[0].uv.y - last.uv.y < 0.016);
        near(last.uv.x, top[0].uv.x);
      }
      last = top[0];
    }
  }
  assert.ok(box(sheet).max.z > floor.max.z && box(sheet).max.z < bank.max.z);
  // UV travel gives the actual streak speed. The shallow, broad run on
  // the bank must carry the same ideal flow as the deeper, narrower trough.
  m.update(0.01);
  const rate = -sheet.material.map.offset.y / 0.01;
  for (const [x, width] of [[-1.3, floor.max.z], [-2.7, box(sheet).max.z]]) {
    const top = vertical(sheet, x, 0.11)[0], next = vertical(sheet, x - 0.25, 0.11)[0];
    const depth = top.point.y - vertical(sheet, x, 0.11, true)[0].point.y;
    near(rate * 0.25 / (next.uv.y - top.uv.y) * depth * 2 * width, g.theoreticalFlowRate);
  }
  m.update(g.cycleDuration / 9);
  assert.notEqual(sheet.material.map.offset.y, 0);
  m.update(g.cycleDuration);
  near(sheet.material.map.offset.y, 0);
  assert.equal(sheet.geometry.attributes.position, position);
});

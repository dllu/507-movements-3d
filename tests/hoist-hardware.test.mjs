import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import * as THREE from 'three';
import { solidSurface } from './helpers/solid-surface.mjs';
import { isClosed } from '../scripts/screen-coincident-faces.mjs';
import { createMovementModel } from '../src/simulation/registry.js';

const catalog = JSON.parse(await readFile(new URL('../src/data/movements.json', import.meta.url)));

test('012–015 rope vertices clear the sheave hangers and block plates throughout motion', () => {
  for (const id of [12, 13, 14, 15]) {
    const model = createMovementModel(catalog.movements[id - 1]);
    const blocks = model.root.userData.blocks ?? model.root.userData.compoundBlocks;
    // 015's stepped grooves have their own profile test in white-pulleys.
    const pulleys = id === 13 ? [blocks.fixedPulley, blocks.movablePulley]
      : id === 14 ? [...blocks.topPulleys, ...blocks.bottomPulleys] : [];
    const solids = [];
    model.root.traverseVisible((part) => {
      if (['bored-sheave-stirrup', 'solid-block-cheek', 'solid-block-crown-skin'].includes(part.userData.role)) {
        solids.push({ part, surface: solidSurface(part.geometry) });
      }
    });
    assert.equal(solids.length, { 12: 1, 13: 2, 14: 11, 15: 2 }[id]);
    for (let sample = 0; sample <= 29; sample += 1) {
      model.update(model.root.userData.animationTiming.authoredCyclePeriod * sample / 29, 0);
      model.root.updateMatrixWorld(true);
      const mesh = blocks.rope.userData.mesh;
      const positions = mesh.geometry.attributes.position;
      for (const pulley of pulleys) {
        const inverse = pulley.matrixWorld.clone().invert();
        const flanges = pulley.userData.rotor.children.filter((child) => child.geometry?.type === 'TorusGeometry');
        for (let index = 0; index < positions.count; index += 1) {
          const p = new THREE.Vector3().fromBufferAttribute(positions, index).applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse);
          for (const flange of flanges) {
            const { radius, tube } = flange.geometry.parameters;
            const gap = Math.hypot(Math.hypot(p.x, p.y) - radius, p.z - flange.position.z) - tube;
            assert.ok(gap > -1e-6, `${id}, phase ${sample}: rope/flange gap ${gap}`);
          }
          if (Math.abs(p.z) < pulley.userData.width / 2) {
            assert.ok(Math.hypot(p.x, p.y) >= pulley.userData.treadRadius - 0.0002,
              `${id}: rope clears the tread body`);
          }
        }
      }
      for (const { part, surface } of solids) {
        const local = part.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
        const point = new THREE.Vector3();
        for (let index = 0; index < positions.count; index += 1) {
          point.fromBufferAttribute(positions, index).applyMatrix4(local);
          assert.ok(!surface.inside(point), `${id}, phase ${sample}: rope clears ${part.userData.role}`);
        }
      }
    }
  }
});

test('014 free effort leaf and reeved parts do not cross through each other', () => {
  const model = createMovementModel(catalog.movements[13]);
  for (let phase = 0; phase <= 16; phase += 1) {
    model.update(model.root.userData.animationTiming.authoredCyclePeriod * phase / 16, 0);
    const curve = model.root.userData.blocks.rope.userData.curve;
    const points = curve.getSpacedPoints(1200);
    const stepLength = curve.getLength() / 1200;
    const skip = Math.ceil(0.12 / stepLength);
    // Ignore neighboring sections of the same strand; all other sections
    // need the full diameter of room, including the final diagonal free end.
    for (let i = 0; i < points.length; i += 1) {
      for (let j = i + skip; j < points.length; j += 1) {
        assert.ok(points[i].distanceToSquared(points[j]) > (0.034 * 2) ** 2,
          `phase ${phase}: separate rope sections ${i}/${j} have finite clearance`);
      }
    }
  }
});

test('013 uses a smaller moving sheave and carries its pin, hanger, and cylindrical load as one assembly', () => {
  const model = createMovementModel(catalog.movements[12]);
  const b = model.root.userData.blocks;
  assert.ok(b.movablePulley.userData.radius < b.fixedPulley.userData.radius);
  assert.equal(b.weight.userData.body.geometry.type, 'CylinderGeometry');
  const loadOffset = b.weight.position.clone().sub(b.movablePulley.position);
  const hangerOrientation = b.movableHanger.quaternion.clone();
  for (let phase = 0; phase <= 29; phase += 1) {
    model.update(model.root.userData.animationTiming.authoredCyclePeriod * phase / 29, 0);
    assert.ok(b.movableHanger.position.distanceTo(b.movablePulley.position) < 1e-12);
    assert.ok(b.weight.position.clone().sub(b.movablePulley.position).distanceTo(loadOffset) < 1e-12);
    assert.ok(b.movableHanger.quaternion.angleTo(hangerOrientation) < 1e-12,
      'the sheave rotates inside its stationary hanger');
  }
});

test('012 sack curves smoothly through its belly, tie and lip', () => {
  const { weight } = createMovementModel(catalog.movements[11]).root.userData.blocks;
  const { points } = weight.children.find((part) => part.userData.role === 'gathered-load-sack').geometry.parameters;
  for (let i = 1; i < points.length - 1; i += 1) {
    const before = points[i].clone().sub(points[i - 1]), after = points[i + 1].clone().sub(points[i]);
    assert.ok(before.angleTo(after) < THREE.MathUtils.degToRad(10), 'no angular shoulder');
  }
  assert.ok(points.some((p) => Math.abs(p.y - 0.23) < 0.02 && p.x < 0.13), 'narrow neck inside tie');
  assert.ok(points.some((p) => p.y > 0.28 && p.x > 0.16), 'gathered lip above tie');
});

test('014 partition edges meet both sides of the crown without poking through it', () => {
  const { topCase, bottomCase, becketEye } = createMovementModel(catalog.movements[13]).root.userData.blocks;
  const front = bottomCase.userData.plates.at(-1);
  const eye = becketEye.geometry.attributes.position;
  const face = solidSurface(front.geometry);
  let seat = Infinity;
  for (let i = 0; i < eye.count; i += 1) {
    const point = new THREE.Vector3().fromBufferAttribute(eye, i).add(becketEye.position).sub(front.position);
    seat = Math.min(seat, face.signedDistance(point));
  }
  assert.ok(seat < -0.005 && seat > -0.018, 'the becket foot seats within one wire radius');
  for (const frame of [topCase, bottomCase]) {
    const { plates, skin } = frame.userData;
    const shell = solidSurface(skin.geometry);
    for (const plate of plates) {
      const p = plate.geometry.attributes.position;
      const bounds = new THREE.Box3().setFromBufferAttribute(p);
      assert.ok(Math.abs(bounds.min.x - shell.box.min.x) < 1e-6);
      assert.ok(Math.abs(bounds.max.x - shell.box.max.x) < 1e-6);
      for (let i = 0; i < p.count; i += 1) {
        const point = new THREE.Vector3().fromBufferAttribute(p, i).add(plate.position);
        assert.ok(!shell.inside(point), 'a partition must end at the inside of the crown');
      }
    }
  }
});

test('each stirrup is a closed strap with material around both ends of its axle', () => {
  for (const id of [12, 13, 15, 16, 17, 18, 19, 20, 21, 22]) {
    const { root } = createMovementModel(catalog.movements[id - 1]);
    root.updateMatrixWorld(true);
    let count = 0;
    root.traverseVisible((frame) => {
      const strap = frame.userData.stirrup;
      if (!strap) return;
      count += 1;
      assert.ok(isClosed(strap.geometry));
      const pin = frame.userData.pin ?? frame.parent.userData.pin;
      const axles = [pin];
      if (id === 18 && root.userData.blocks.stirrup === strap) axles.push(root.userData.blocks.lowerFixed.userData.pin);
      for (const axle of axles) {
        const radius = axle.userData.rotor.children[0].geometry.parameters.radiusTop;
        const direction = axle.getWorldDirection(new THREE.Vector3()).negate();
        for (let i = 0; i < 12; i += 1) {
          // Start away from the radial edges shared by two cap triangles.
          const angle = 0.25 + i * Math.PI / 6;
          const hits = (r) => {
            const origin = axle.localToWorld(new THREE.Vector3(r * Math.cos(angle), r * Math.sin(angle), 1));
            return new THREE.Raycaster(origin, direction).intersectObject(strap, false).length;
          };
          assert.equal(hits(radius), 0, `${id} shaft clears the bore`);
          assert.equal(hits(radius + 0.013), 2, `${id} both eyes surround the pin`);
        }
      }
    });
    assert.ok(count > 0);
  }
});

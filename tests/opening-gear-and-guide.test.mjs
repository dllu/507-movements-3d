import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import catalog from '../src/data/movements.json' with { type: 'json' };
import { MovementEngine } from '../src/simulation/async-engine.js';
import { disposeMovementModel } from '../src/simulation/dispose-model.js';
import { loadMovementModel } from '../src/simulation/model-loader.js';
import { bakedMujocoRoutes } from '../src/simulation/baked/mujoco-baked-routes.js';
import { makeBakedMujocoModel } from '../src/simulation/baked/mujoco-playback.js';
import { SEE_THROUGH_OPACITY } from '../src/simulation/see-through-part.js';

function openingCamera(model, aspect) {
  const camera = new THREE.PerspectiveCamera();
  const controls = {
    target: new THREE.Vector3(),
    update() { camera.lookAt(this.target); camera.updateMatrixWorld(true); },
  };
  const container = { clientWidth: 1000 * aspect, clientHeight: 1000 };
  MovementEngine.prototype.fitCamera.call({ model, camera, controls, container }, model.cameraDirection);
  return camera;
}

test('027 shaft projections emerge from the carrier and the far rim as on the plate', async () => {
  const model = await loadMovementModel(catalog.movements[26]);
  try {
    const { driven, drivenShaft, driverShaft, driver } = model.root.userData.blocks;
    model.update(0);
    model.root.updateMatrixWorld(true);
    const end = (shaft, sign) => shaft.position.clone().add(new THREE.Vector3(0, 0, sign * shaft.userData.length / 2));
    const hub = driver.userData.rotor.children.find((part) => part.geometry?.type === 'CylinderGeometry');
    const face = new THREE.Box3().setFromObject(hub).max.z;
    for (const aspect of [0.7, 1.1, 2.4]) {
      const camera = openingCamera(model, aspect);
      const view = (p) => p.clone().project(camera).multiply(new THREE.Vector3(aspect, 1, 0));
      const radius = driven.userData.radius;
      const diameter = view(new THREE.Vector3(0, radius, 0)).distanceTo(view(new THREE.Vector3(0, -radius, 0)));
      const span = view(end(driverShaft, 1)).sub(view(driver.position.clone().setZ(face)));
      // About 175 right and 81 down on the 510-pixel wheel.
      assert.ok(span.x / diameter > 0.31 && span.x / diameter < 0.38);
      assert.ok(span.y / diameter < -0.12 && span.y / diameter > -0.19);
      const back = view(end(drivenShaft, -1)).sub(view(driven.position));
      assert.ok(back.x / diameter < -0.5 && back.x / diameter > -0.56);
      assert.ok(back.y / diameter > 0.15 && back.y / diameter < 0.23);
    }
  } finally {
    disposeMovementModel(model);
  }
});

test('039 frames the working orbit while retaining the uncut upper rod for inspection', async () => {
  const model = await loadMovementModel(catalog.movements[38]);
  try {
    const { blocks, geometry } = model.root.userData;
    const camera = openingCamera(model, 1.1);
    const { ringRadius, rodLength } = geometry;
    const diameter = new THREE.Vector3(0, ringRadius, 0).project(camera).y
      - new THREE.Vector3(0, -ringRadius, 0).project(camera).y;
    assert.ok(diameter > 1, 'hoop fills at least half the view height');
    const wrist = blocks.connectingRod.children.find((c) => c.userData.role === 'upper-wrist-pin-in-rod-eye');
    assert.equal(wrist.position.y, rodLength);
    assert.ok(wrist.getWorldPosition(new THREE.Vector3()).project(camera).y > 1);
    for (let i = 0; i <= 48; i += 1) {
      model.update(geometry.orbitPeriod * i / 48);
      model.root.updateMatrixWorld(true);
      const foot = blocks.connectingRod.getWorldPosition(new THREE.Vector3());
      assert.ok(foot.distanceTo(blocks.planet.position) < 1e-10);
      assert.ok(Math.abs(foot.project(camera).y) < 0.7, 'lower eye stays in frame');
    }
  } finally {
    disposeMovementModel(model);
  }
});

test('119 retains a solid slotted guide in front of the visible baked pinion', async () => {
  const route = bakedMujocoRoutes[119];
  const bundle = JSON.parse(gunzipSync(await readFile(route.asset())));
  const model = makeBakedMujocoModel(bundle, await route.geometry(), route);
  try {
    const { parts, setSectionView } = model.root.userData;
    const { guide, pinion, shaft } = parts;
    for (const time of [0, 2, 4, 6, 8]) {
      model.update(time);
      const front = new THREE.Box3().setFromObject(guide);
      assert.ok(new THREE.Box3().setFromObject(pinion).max.z < front.min.z);
      assert.ok(new THREE.Box3().setFromObject(shaft).max.z > front.max.z);
      assert.ok(guide.visible && guide.material.transparent && !guide.material.depthWrite);
      assert.equal(guide.material.opacity, SEE_THROUGH_OPACITY);
      assert.equal(guide.castShadow, false);
      assert.equal(pinion.material.transparent, false);
      setSectionView(true);
      assert.equal(guide.visible, false);
      setSectionView(false);
    }
  } finally {
    model.dispose();
  }
});

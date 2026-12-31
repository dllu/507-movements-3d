import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { makeVariableRadiusCrank } from '../src/simulation/variable-radius-crank.js';
import { makeLinkedVariableCrank } from '../src/simulation/linked-variable-crank.js';
import { createAuthoredCrossedSlotMovement } from '../src/simulation/authored-crossed-slots.js';
import { disposeMovementModel } from '../src/simulation/dispose-model.js';

// Read the actual face order at a point shared by two or more projected
// outlines. A view through a hole must not count as a visible face.
function frontToBack(point, ...parts) {
  const ray = new THREE.Raycaster(new THREE.Vector3(point.x, point.y, 5), new THREE.Vector3(0, 0, -1));
  const hits = ray.intersectObjects(parts, false).map((hit) => hit.object);
  const order = [...new Set(hits)].map((mesh) => mesh.name || mesh.userData.role);
  assert.deepEqual(order, parts.map((mesh) => mesh.name || mesh.userData.role));
}

for (const [id, create] of [[168, makeVariableRadiusCrank], [169, makeLinkedVariableCrank]]) {
  test(`${id} shows the short crank and its round seat in front of the pitman`, () => {
    const model = create();
    const { parts: p, geometry: g } = model.root.userData;
    try {
      for (let i = 0; i <= 128; i++) {
        model.update(g.period * i / 128);
        const probe = p.auxiliaryCrank.localToWorld(new THREE.Vector3(g.radius - 0.18, 0, 0));
        frontToBack(probe, p.auxiliaryCrank, p.auxiliarySeat, p.pitman);
        if (id === 168) {
          const rib = p.slottedCrank.localToWorld(new THREE.Vector3(model.root.userData.state.slotRadius, 0.12, 0));
          frontToBack(rib, p.slottedCrank, p.pitman);
        } else {
          const eye = p.connectingLink.localToWorld(new THREE.Vector3(0.14, 0, 0));
          frontToBack(eye, p.pitman, p.connectingLink);
        }
      }
    } finally {
      model.dispose();
    }
  });
}

test('252 exposes both oblique arms over the collars and keeps the collars clear of both guides', () => {
  const model = createAuthoredCrossedSlotMovement({ id: 252 });
  const { blocks: b, timeline } = model.root.userData;
  const bounds = (part) => new THREE.Box3().setFromObject(part, true);
  try {
    for (let i = 0; i <= 64; i++) {
      model.update(timeline.demonstrationPeriod * i / 64);
      model.root.updateMatrixWorld(true);
      for (const side of ['left', 'right']) {
        const arm = b[side + 'Arm'];
        const roller = b[side + 'Roller'];
        const front = b[side + 'RollerFrontFlange'];
        const rear = roller.children.find((part) => part.userData.role.endsWith('rear-retaining-flange'));
        const point = roller.localToWorld(new THREE.Vector3(side === 'left' ? -0.54 : 0.54, 0.81, 0));
        frontToBack(point, arm, front, b.slottedFrame, rear);
        const pin = bounds(b[side + 'RollerPin']);
        const plate = bounds(b.slottedFrame);
        assert.ok(bounds(rear).max.z < plate.min.z);
        assert.ok(plate.max.z < bounds(front).min.z);
        assert.ok(bounds(front).max.z < bounds(arm).min.z);
        assert.ok(pin.min.z < bounds(rear).min.z && pin.max.z > bounds(arm).max.z);
      }
    }
  } finally {
    disposeMovementModel(model);
  }
});

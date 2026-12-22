import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createAuthoredPlateEscapementMovement } from '../src/simulation/authored-plate-escapements.js';
import { placeFlat, toFlat } from '../src/simulation/plate-escapement-kit.js';

const cylinder = createAuthoredPlateEscapementMovement({ id: 295 });
const lever = createAuthoredPlateEscapementMovement({ id: 296 });

// Test an actual vertex against a finite edge. A cycle that advances by
// exactly one pitch can still deliver almost no impulse at either pallet.
function touches(a, b) {
  for (let i = 0; i < a.length; i += 2) {
    for (let j = 0; j < b.length; j += 2) {
      const next = (j + 2) % b.length;
      const x = a[i] - b[j], y = a[i + 1] - b[j + 1];
      const dx = b[next] - b[j], dy = b[next + 1] - b[j + 1];
      const t = THREE.MathUtils.clamp((x * dx + y * dy) / Math.max(1e-20, dx * dx + dy * dy), 0, 1);
      if ((x - t * dx) ** 2 + (y - t * dy) ** 2 < 1e-12) return true;
    }
  }
  return false;
}

for (const [id, model, minimum] of [[295, cylinder, 0.38], [296, lever, 0.18]]) {
  test(id + ' follows the working faces on both vibrations', () => {
    const { solution: s, kinematics: k, contactOutlines: o } = model.root.userData;
    const travel = [0, 0];
    const cells = o.wheelCells.filter(c => id === 296 || c.layer === 1).map(c => toFlat(c.points));
    for (let i = 1; i <= s.stepsPerPeriod; ++i) {
      const advance = (s.angles[i] - s.angles[i - 1]) / s.pitch;
      if (s.states[i] !== 1 || advance < 0.00016) continue;
      const t = s.startTime + i * s.dt - k.timeOrigin;
      const angle = k.rockerAngle(t);
      const swing = Math.sign(angle - k.rockerAngle(t - s.dt));
      if (!swing) continue;
      // The cylinder lips run on the tooth heads, never on their stems.
      // The lever takes clockwise and anticlockwise lift on opposite ends.
      const faces = o.pieces.filter((piece, n) => id === 295
        ? o.pieceLayers[n] === 1 : swing * piece[0] > 0)
        .map(piece => placeFlat(piece, { x: o.pivot[0], y: o.pivot[1], angle }));
      const contact = cells.some(cell => {
        const tooth = placeFlat(cell, { x: 0, y: 0, angle: k.wheelAngle(t) });
        return tooth[1] >= 0 && faces.some(face => touches(face, tooth) || touches(tooth, face));
      });
      if (contact) travel[Number(swing > 0)] += advance;
    }
    for (const lift of travel) assert.ok(lift > minimum && lift < 0.5, 'lift in pitches ' + lift);
  });
}

test('296 pin stays against the fork through the mouth and clears the horns outside', () => {
  const pin = lever.root.getObjectByName('roller-pin');
  const fork = lever.root.getObjectByName('pallet-lever-E-B-C');
  const outline = fork.geometry.userData.outline.outer;
  const edges = outline.map(([x, y], i) => new THREE.Line3(new THREE.Vector3(x, y, 0),
    new THREE.Vector3(...outline[(i + 1) % outline.length], 0)));
  pin.geometry.computeBoundingBox();
  const radius = pin.geometry.boundingBox.max.x;
  const point = new THREE.Vector3();
  const k = lever.root.userData.kinematics;
  for (let i = 0; i <= 2048; i++) {
    const t = k.period * i / 2048;
    lever.update(t);
    const center = fork.worldToLocal(pin.getWorldPosition(new THREE.Vector3()));
    center.z = 0;
    const gap = Math.min(...edges.map(e => e.closestPointToPoint(center, true, point).distanceTo(center))) - radius;
    assert.ok(gap > 0.00049, 'pin through fork at ' + t);
    if (Math.abs(k.rockerAngle(t + 1e-6) - k.rockerAngle(t)) > 1e-9) {
      assert.ok(gap < 0.00051, 'fork moves without its pin at ' + t);
    }
  }
});

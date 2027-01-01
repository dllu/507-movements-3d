import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createMovementModel } from '../src/simulation/registry.js';
import { disposeObject3D } from '../src/simulation/dispose-model.js';

const catalog = JSON.parse(readFileSync(new URL('../src/data/movements.json', import.meta.url))).movements;

// Signed exterior angles detect both the old abrupt shoulder and an arc
// accidentally taking a full turn around an eye before exiting the shank.
function checkTurns(mesh, squareEnds = 0, limit = 3) {
  const { shapes, options } = mesh.geometry.parameters;
  const shape = Array.isArray(shapes) ? shapes[0] : shapes;
  const points = shape.getPoints(options.curveSegments);
  if (points[0].equals(points.at(-1))) points.pop();
  const at = i => points[(i + points.length) % points.length];
  const edges = points.map((p, i) => at(i + 1).clone().sub(p));
  const turns = edges.map((e, i) => {
    const next = edges[(i + 1) % edges.length];
    assert.ok(e.length() > 1e-7, 'no repeated points');
    return Math.atan2(e.cross(next), e.dot(next)) * 180 / Math.PI;
  });
  const net = turns.reduce((a, b) => a + b);
  assert.ok(Math.abs(Math.abs(net) - 360) < 1e-6, mesh.userData.role);
  const corners = turns.flatMap((angle, i) => Math.abs(angle) > limit ? [at(i + 1)] : []);
  assert.equal(corners.length, squareEnds, mesh.userData.role);
  for (const p of corners) {
    assert.ok(p.x < -1 || p.x > 2, 'corners confined to cut ends');
  }
}

for (const [id, keys] of [
  [75, ['barBody', 'rodBody']], [286, ['toeBody']], [332, ['sideLeverPivotA']], [333, ['longLinkBody']],
  [335, ['beamBody']], [337, ['beamBody']], [338, ['beamBody']], [340, ['beamBody']],
  [350, ['leverPlate']], [390, ['topLever']], [401, ['treadleBeam']],
  [416, ['treadleHub', 'crankArm']], [505, ['carrierBar']],
]) test(`${id} arm profiles turn continuously at each eye`, () => {
  const { root } = createMovementModel(catalog[id - 1]);
  const b = id === 75 ? root.userData.parts : root.userData.blocks;
  try {
    for (const key of keys) checkTurns(b[key], id === 332 ? 2 : id === 390 ? 4 : 0, id === 286 ? 5 : 3);
    if (id === 340) checkTurns(b.pillar.children.find(o => o.isMesh));
  } finally { disposeObject3D(root); }
});

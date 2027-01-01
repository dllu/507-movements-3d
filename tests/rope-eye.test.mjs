import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Vector3 } from 'three';
import { loadMovementModel } from '../src/simulation/model-loader.js';
import { disposeMovementModel } from '../src/simulation/dispose-model.js';
import { makeWeightedBellCrankModel } from '../src/simulation/baked/weighted-bell-crank.js';
import { gunzipSync } from 'node:zlib';

const catalog = JSON.parse(await readFile(new URL('../src/data/movements.json', import.meta.url))).movements;
const ties = {
  13:1, 14:1, 16:3, 17:3, 18:1, 19:5, 20:5, 21:3, 22:5, 23:2,
  154:2, 244:1, 247:1, 251:1, 261:1, 271:1, 282:1, 407:1, 439:2,
  457:1, 458:2, 459:2, 473:2, 493:1, 494:1,
};

function find(root, role) {
  const found = [];
  root.traverseVisible(o => { if (o.userData.role === role) found.push(o); });
  return found;
}

function checkBight(knot) {
  const [loop] = find(knot, 'rope-bight-through-eye');
  const [binding] = find(knot, 'rope-eye-seizing');
  const { wireRadius, exitHeight } = knot.userData;
  const line = loop.geometry._laid.centers;
  assert.ok(line[0].distanceTo(new Vector3(0,exitHeight,0)) < 1e-6);
  assert.ok(line.some(v => v.y < -wireRadius && v.z < 0));
  assert.ok(line.some(v => v.y < -wireRadius && v.z > 0));
  const tuck = line.at(-1);
  binding.geometry.computeBoundingBox();
  assert.ok(binding.geometry.boundingBox.containsPoint(tuck.clone().sub(binding.position)));
}

// Compare the actual strand vertices with the round stock. In particular,
// the diagonal lead in 17 has to go around the axle, not through it.
function checkStock(knot, rings) {
  const loop = knot.children[0], positions = loop.geometry.attributes.position;
  const v = new Vector3();
  let nearest = Infinity;
  for (const ring of rings) {
    const { radius, tube } = ring.geometry.parameters;
    const toRing = ring.matrixWorld.clone().invert().multiply(loop.matrixWorld);
    if (v.setFromMatrixPosition(toRing).length() > 2*radius) continue;
    for (let i = 0; i < positions.count; ++i) {
      v.fromBufferAttribute(positions,i).applyMatrix4(toRing);
      nearest = Math.min(nearest, Math.hypot(Math.hypot(v.x,v.y)-radius,v.z)-tube);
    }
  }
  assert.ok(nearest >= -1e-5 && nearest < .006, `loop to stock distance ${nearest}`);
}

for (const [key,count] of Object.entries(ties)) test(`${key} ties its standing lines into seized loops`, async () => {
  const id = Number(key);
  const model = id === 154
    ? makeWeightedBellCrankModel(JSON.parse(gunzipSync(await readFile(
      new URL('../src/simulation/baked/assets/154.json.gz', import.meta.url)))))
    : await loadMovementModel(catalog[id-1]);
  const { root } = model, d = root.userData;
  try {
    const knots = find(root,'seized-rope-eye'), rings = [];
    assert.equal(knots.length,count);
    knots.forEach(checkBight);
    root.traverseVisible(o => { if (o.geometry?.type === 'TorusGeometry') rings.push(o); });
    for (let i=0; i<=12; ++i) {
      model.update((d.animationTiming?.authoredCyclePeriod ?? 12)*i/12,0);
      root.updateMatrixWorld(true);
      for (const knot of knots) {
        const exit = knot.localToWorld(new Vector3(0,knot.userData.exitHeight,0));
        if ([13,14,16,17,18,19,20,21,22,23,244,247,251,261,271,282,473,493].includes(id))
          checkStock(knot,rings);
        if (id === 244) {
          const lines = find(root,'scale-pan-suspension-cable').filter(o => o.isMesh);
          assert.equal(lines.length,4);
          for (const line of lines) {
            const top = line.localToWorld(line.geometry._laid.centers[0].clone());
            assert.ok(top.distanceTo(exit) < .041);
          }
        } else {
          const mesh = id === 251 ? d.blocks.rope.userData.mesh : knot.parent;
          const { centers, trim, length } = mesh.geometry._laid;
          if (trim) assert.ok(trim.span > 0 && trim.span < length);
          const ends = [centers[0],centers.at(-1)].map(v => mesh.localToWorld(v.clone()));
          assert.ok(Math.min(...ends.map(p => p.distanceTo(exit))) < .0005, 'no loose end above knot');
        }
      }
    }
  } finally { disposeMovementModel(model); }
});

for (const [id,count] of [[278,1],[359,2]]) test(`${id} turns through the bore to the stopper`, async () => {
  const model = await loadMovementModel(catalog[id-1]);
  try {
    const stoppers = find(model.root,'rope-stopper-at-through-hole');
    assert.equal(stoppers.length,count);
    for (let i=0;i<=24;++i) {
      model.update(model.root.userData.animationTiming.authoredCyclePeriod*i/24,0);
      for (const knot of stoppers) {
        const g = knot.parent.geometry;
        assert.ok(g._laid.centers.at(-1).distanceTo(knot.position) < 1e-6);
        const entry = g.parameters.path.getPointAt(1);
        const offset = knot.position.clone().sub(entry);
        assert.ok(Math.abs(offset.length() - (id === 278 ? .153 : .185)) < 1e-6);
        assert.ok(offset.dot(new Vector3(0,-1,0).applyQuaternion(knot.quaternion)) > .15);
      }
    }
  } finally { disposeMovementModel(model); }
});

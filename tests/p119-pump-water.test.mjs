import test from 'node:test';
import assert from 'node:assert/strict';
import {FrontSide, Vector3} from 'three';
import {solidSurface} from './helpers/solid-surface.mjs';
import {createAuthoredLiftPumpMovement} from '../src/simulation/authored-lift-pumps.js';
import {createAuthoredForcePumpMovement} from '../src/simulation/authored-force-pumps.js';
import {createAuthoredDoubleActingPumpMovement} from '../src/simulation/authored-double-acting-pumps.js';
import {createAuthoredLanternBellowsPumpMovement} from '../src/simulation/authored-lantern-bellows-pumps.js';
import {createAuthoredDiaphragmPumpMovement} from '../src/simulation/authored-diaphragm-pumps.js';
import {createAuthoredOldRotaryPumpMovement} from '../src/simulation/authored-old-rotary-pumps.js';
import {createAuthoredCaryRotaryPumpMovement} from '../src/simulation/authored-cary-rotary-pumps.js';
import {createAuthoredBalancePumpMovement} from '../src/simulation/authored-balance-pumps.js';
import {createAuthoredHydrostaticPressMovement} from '../src/simulation/authored-hydrostatic-presses.js';
import {createAuthoredRobertsonJackMovement} from '../src/simulation/authored-robertson-jacks.js';
import {applyShadowPolicy} from '../src/simulation/shadow-policy.js';
import {disposeObject3D} from '../src/simulation/dispose-model.js';

function check(id, factory, title, run) {
  test(id + ' ' + title, () => {
    const model = factory({id});
    const {blocks, geometry} = model.root.userData;
    const at = phase => {
      model.update(geometry.cycleDuration * phase);
      model.root.updateMatrixWorld(true);
    };
    try {
      applyShadowPolicy(model.root);
      at(0);
      run(blocks, at);
    } finally {
      disposeObject3D(model.root);
    }
  });
}

// Compare the actual exposed triangle edges across independent meshes,
// including their world transforms and the active surface draw range.
function rim(mesh) {
  const {attributes: {position}, index, drawRange} = mesh.geometry;
  const end = Math.min(index?.count ?? position.count, drawRange.start + drawRange.count);
  const points = new Map();
  const keys = Array.from({length: position.count}, (_, i) => {
    const p = new Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
    const key = p.toArray().map(x => Math.round(x * 1e5)).join(',');
    points.set(key, p);
    return key;
  });
  const key = i => keys[index ? index.getX(i) : i];
  const counts = new Map();
  for (let i = drawRange.start; i < end; i += 3) for (let j = 0; j < 3; j++) {
    const a = key(i + j), b = key(i + (j + 1) % 3);
    if (a === b) continue;
    const pair = a < b ? a + '|' + b : b + '|' + a;
    counts.set(pair, 1 + (counts.get(pair) ?? 0));
  }
  return [...counts].filter(([, count]) => count === 1)
    .map(([edge]) => edge.split('|').map(k => points.get(k)));
}

function shared(a, b, expected, filter = () => true) {
  const target = rim(b);
  // Compare world points directly. A translation such as 451's pump
  // offset can put two float32 positions either side of a rounding bin.
  const close = (p, q) => p.distanceTo(q) < 1e-6;
  const joined = rim(a).filter(filter).filter(([p, q]) => target.some(([u, v]) =>
    (close(p, u) && close(q, v)) || (close(p, v) && close(q, u))));
  assert.equal(joined.length, expected, a.userData.role + ' to ' + b.userData.role);
}

for (const id of [448, 449, 450, 451]) {
  check(id, id <= 449 ? createAuthoredLiftPumpMovement : createAuthoredForcePumpMovement,
    'moving cut columns stay open to the branches without a travelling shadow', (b, at) => {
      assert.equal(b.barrel.receiveShadow, false);
      const water = b.upperChamberWater ?? b.cylinderWater;
      assert.equal(water.material.side, FrontSide);
      for (const phase of [0, .25, .75]) {
        at(phase);
        if (id > 448) shared(water, b.deliveryWater ?? b.pumpDeliveryWater, 32);
        if (id === 451) {
          shared(b.chamberWater, b.selectedOutletWater, 32);
          shared(b.chamberWater, b.alternativeOutletWater, 80, edge => edge.some(p => p.z < -.00601));
        }
      }
    });
}

check(452, createAuthoredDoubleActingPumpMovement, 'both moving columns have open ends at the manifold', (b, at) => {
  for (const phase of [0, .25, .5, .75]) {
    at(phase);
    for (const chamber of [b.lowerChamberWater, b.upperChamberWater]) {
      assert.equal(rim(chamber).length, 4);
      shared(chamber, b.passageWater, 4);
    }
  }
});

check(453, createAuthoredLanternBellowsPumpMovement, 'no broken rim at the bent discharge riser', b => {
  const breaks = rim(b.commonDischarge.water).filter(edge => edge.some(v => Math.abs(v.y - 1.90) < 1e-6));
  assert.deepEqual(breaks, []);
});

check(454, createAuthoredDiaphragmPumpMovement, 'check passages share the submerged chamber shading', b => {
  for (const part of [b.suctionPipe, b.deliveryBranch, b.deliveryRiser]) {
    assert.equal(part.water.material.color.getHex(), b.chamberWater.material.color.getHex());
    assert.equal(part.water.material.opacity, b.chamberWater.material.opacity);
    assert.ok(part.water.material.map);
  }
});

for (const id of [455, 456]) {
  check(id, id === 455 ? createAuthoredOldRotaryPumpMovement : createAuthoredCaryRotaryPumpMovement,
    'square ports meet the round bores and no blade shadow crosses the back head', b => {
      for (const pipe of [b.inletWater, b.outletWater]) {
        shared(pipe, b.annulusWater ?? b.chamberWater, pipe.options.radialSegments);
      }
      for (const wall of id === 455 ? [b.rearCover, b.rotorRearWeb] : b.backHead.slice(0, 2)) {
        assert.equal(wall.receiveShadow, false);
      }
    });
}

check(465, createAuthoredBalancePumpMovement, 'continuous discharge starts in the joint and follows the bend', b => {
  const stream = b.deliveryDischarge;
  const points = stream.path.points;
  assert.ok(points[0].distanceTo(new Vector3(0, .62, .55)) < 1e-6);
  assert.ok(points.some(p => p.y > 1.18));
  shared(stream, b.reservoir, stream.options.radialSegments);
});

check(466, createAuthoredHydrostaticPressMovement, 'the return matches its slot and the changing cistern surface', (b, at) => {
  const jet = b.returnStream;
  assert.equal(jet.options.rectangular, true);
  // At the crossing the pressurized channel must be isolated from the
  // return behind it, even with the safety valve closed.
  const caseSolids = b.valveChest.children.map(part => solidSurface(part.geometry));
  const iron = z => caseSolids.some(part => part.inside(new Vector3((333 - 262) / 72, (280 - 299) / 72, z)));
  assert.equal(iron(-.05), false);
  assert.equal(iron(-.10), true);
  assert.equal(iron(-.20), false);
  assert.equal(iron(-.30), true);
  for (const phase of [.4, .86, .92, .97, 1]) {
    at(phase);
    // Six segments on each curved lip plus the two vertical edges.
    shared(b.chestWater, b.barrelWater, 14);
    assert.equal(jet.visible, phase > .84 && phase < 1);
    if (jet.visible) {
      shared(b.chestWater, b.releaseWater, 4);
      shared(jet, b.releaseWater, 4);
      shared(jet, b.reservoirWater, 4);
      const points = jet.path.points;
      assert.ok(points.every((p, i) => !i || p.y < points[i - 1].y));
    }
  }
});

check(467, createAuthoredRobertsonJackMovement, 'rising chamber and fixed pipe share an uncapped half bore', (b, at) => {
  for (const phase of [0, .45, .72, .93]) {
    at(phase);
    shared(b.internalPressurePipe, b.pressureChamber, 48);
  }
});

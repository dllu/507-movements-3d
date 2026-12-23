import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {createAuthoredLiftPumpMovement} from '../src/simulation/authored-lift-pumps.js';
import {createAuthoredForcePumpMovement} from '../src/simulation/authored-force-pumps.js';
import {solidSurface, surfacePoints} from './helpers/solid-surface.mjs';

function insidePassages(water, ...walls) {
  const points = surfacePoints(water.geometry);
  for (const wall of walls) {
    const solid = solidSurface(wall.geometry);
    const transform = wall.matrixWorld.clone().invert().multiply(water.matrixWorld);
    for (const point of points) {
      const q = point.clone().applyMatrix4(transform);
      if (!solid.box.containsPoint(q)) continue;
      const gap = solid.signedDistance(q, .01);
      assert.ok(gap >= -1e-5, `${water.userData.role} crosses ${wall.userData.role} by ${-gap} at ${q.toArray()}`);
    }
  }
}

for (const id of [448, 449, 450, 451]) {
  test(`${id} primed water follows the piston and stays in the check passages`, () => {
    const lift = id <= 449;
    const model = (lift ? createAuthoredLiftPumpMovement : createAuthoredForcePumpMovement)({id});
    const {blocks: b, geometry: g} = model.root.userData;
    const chamber = b.lowerChamberWater ?? b.cylinderWater;
    const delivery = b.deliveryWater ?? b.pumpDeliveryWater;
    const seat = b.footValveSeat ?? b.suctionValveSeat;
    const geometry = chamber.geometry;
    const box = mesh => new THREE.Box3().setFromObject(mesh);
    const at = phase => {
      model.update(g.cycleDuration * phase);
      model.root.updateMatrixWorld(true);
    };
    at(0);
    insidePassages(b.suctionWater, b.suctionPipe, seat);
    if (id === 448) {
      insidePassages(b.spill, b.spout, b.barrel);
      assert.ok(box(b.spout).max.x > box(b.upperChamberWater).min.x);
    } else if (id === 449) {
      insidePassages(delivery, b.deliveryPipe, b.deliveryBell, b.deliveryFlapSeat);
    } else if (id === 450) {
      insidePassages(delivery, b.deliveryPipe, b.deliveryValveBody, b.deliveryValveSeat);
    } else {
      insidePassages(delivery, b.pumpDeliveryPipe, b.chamberNeck, b.deliveryValveSeat);
      insidePassages(b.selectedOutletWater, b.selectedOutlet, b.chamberNeck);
    }
    for (let i = 0; i <= 32; i++) {
      at(i / 32);
      assert.equal(chamber.geometry, geometry);
      const top = lift ? box(b.pistonValveSeat).max.y : box(b.pistonBody).min.y;
      assert.ok(Math.abs(top - box(chamber).max.y - .006) < 1e-6);
      assert.ok(Math.abs(box(seat).max.y - box(b.suctionWater).max.y - .006) < 1e-6);
      assert.ok(Math.abs(box(chamber).min.y - box(seat).max.y - .006) < 1e-6);
      if (lift) assert.ok(Math.abs(box(b.upperChamberWater).min.y - box(b.pistonBody).max.y - .006) < 1e-6);
    }
    const scroll = (water, phase) => { at(phase); return water.material.map.offset.y; };
    for (const water of [b.suctionWater, delivery].filter(Boolean)) {
      const up = water === b.suctionWater || lift;
      const initialUpstroke = id === 451 ? !up : up;
      const shut = initialUpstroke ? .4 : .9, open = initialUpstroke ? .9 : .4;
      assert.equal(scroll(water, shut), scroll(water, shut + .05));
      assert.notEqual(scroll(water, open), scroll(water, open + .05));
      assert.equal(scroll(water, 0), scroll(water, 1));
    }
  });
}

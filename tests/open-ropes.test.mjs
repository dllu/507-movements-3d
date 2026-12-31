import assert from 'node:assert/strict';
import test from 'node:test';
import loadMujoco from '@mujoco/mujoco';
import catalog from '../src/data/movements.json' with {type:'json'};
import {disposeMovementModel} from '../src/simulation/dispose-model.js';
import {createAuthoredSafetyStopMovement} from '../src/simulation/authored-safety-stops.js';
import {createAuthoredSpringReturnBellHammerMovement} from '../src/simulation/authored-spring-return-bell-hammers.js';
import {makePumpCatchDrive} from '../src/simulation/pump-catch.js';
import {pumpCatchRopeCenterline} from '../src/simulation/pump-catch-rope-mesh.js';
import {liftRope, pumpRope, bellRope, bellTail} from '../src/simulation/mujoco-open-rope/problems.js';
import {ropeTrack} from '../src/simulation/mujoco-open-rope/playback.js';
import lift from '../src/simulation/mujoco-open-rope/lift.js';
import pump from '../src/simulation/mujoco-open-rope/pump.js';
import bell from '../src/simulation/mujoco-open-rope/bell.js';
import tail from '../src/simulation/mujoco-open-rope/tail.js';

function near(actual, expected, tolerance) {
  assert.ok(Math.abs(actual-expected) < tolerance, `${actual} vs ${expected} within ${tolerance}`);
}

test('278 keeps material length through impact, rebound and reset', t => {
  const model = createAuthoredSafetyStopMovement(catalog.movements[277]);
  t.after(() => disposeMovementModel(model));
  const {stateAtTime, geometry, blocks} = model.root.userData;
  let closest = Infinity;
  for (let i=0; i<=1640; i++) {
    const state = stateAtTime(i/400);
    const points = state.stubPoints;
    near(points.at(-1).distanceTo(state.ropeEye), 0, 1e-10);
    let length = 0;
    for (let j=0; j<points.length; j++) {
      const p = points[j];
      if (j) length += p.distanceTo(points[j-1]);
      closest = Math.min(closest,p.y-geometry.platformTopY-geometry.ropeRadius);
      for (let k=0; k<j-2; k++) assert.ok(p.distanceTo(points[k]) > 2*geometry.ropeRadius);
    }
    near(length,geometry.ropeStubLength,1e-10);
    if (i%10 === 0) {
      model.update(i/400);
      near(blocks.lowerRope.userData.mesh.geometry._laid.length,length,1e-10);
    }
  }
  assert.ok(closest > 0 && closest < .01);
  const tip = time => stateAtTime(time).stubPoints[0];
  assert.ok(tip(.82).y > tip(.75).y+.025);
  assert.ok(tip(2.5).distanceTo(tip(2)) < .002);
  assert.ok(tip(1).x > .9);
  near(stateAtTime(7.5).upperBrokenEnd.distanceTo(stateAtTime(8).upperBrokenEnd),0,1e-10);
});

test('086 moves on both sides of the vertical through the finite plinth opening', t => {
  const model = makePumpCatchDrive();
  t.after(() => disposeMovementModel(model));
  const {completeHardware:hardware, source, stateAtTime} = model.root.userData;
  const {radius, ropeLength, ropeRadius} = hardware;
  const top = (source.center[1]-source.base.top)/source.scale;
  const bottom = (source.center[1]-source.base.bottom)/source.scale;
  let left = 0, right = 0, gap = Infinity;
  for (let i=0; i<=1650; i++) {
    const {q,time} = stateAtTime(3.235+i/2000);
    const {points} = pumpCatchRopeCenterline(q,{...hardware,time});
    let length = 0;
    for (let j=1; j<points.length; j++) {
      const [x,y,z] = points[j], [a,b,c] = points[j-1];
      length += Math.hypot(x-a,y-b,z-c);
      const dx = Math.max(0,.325-Math.abs(x+radius));
      const dy = Math.max(0,y-top,bottom-y);
      gap = Math.min(gap, Math.hypot(dx,dy) - ropeRadius);
      if (y < -.85 && y > top) {
        left = Math.min(left,x+radius);
        right = Math.max(right,x+radius);
      }
    }
    near(length,ropeLength,1e-5);
  }
  assert.ok(gap > .005 && gap < .025);
  assert.ok(left < -.04 && right > .14);
});

test('420 releases and rings with a moving cord on each side of the grip', t => {
  const model = createAuthoredSpringReturnBellHammerMovement(catalog.movements[419]);
  t.after(() => disposeMovementModel(model));
  const {geometry, stateAtTime, blocks} = model.root.userData;
  const end = blocks.pullHand.getObjectByName('loose-rope-tail');
  let min = 0, max = 0, minTail = 0, maxTail = 0;
  for (let i=0; i<=400; i++) {
    const time = i/100, {tailTip,gripPosition} = stateAtTime(time);
    model.update(time);
    const {centers,along,length} = blocks.pullCord.geometry._laid;
    near(length,geometry.pullCordLength+.03,.0003); // tie-in inside lever
    near(centers.at(-1).distanceTo(gripPosition),0,1e-8);
    const x = centers[along/2].x - (tailTip.x+gripPosition.x)/2;
    const tailX = end.geometry._laid.centers.at(-1).x * blocks.pullHand.scale.x;
    if (time > 1.55 && time < 2.25) {
      min = Math.min(min,x);
      max = Math.max(max,x);
      minTail = Math.min(minTail,tailX);
      maxTail = Math.max(maxTail,tailX);
    }
  }
  assert.ok(min < -.06 && max > .09);
  assert.ok(minTail < -.04 && maxTail > .04);
});

// Compare material coordinates in the actual recording with the live solver,
// independently of the final spline fit and its length normalization.
test('all four baked tracks follow the live material nodes', async t => {
  const mj = await loadMujoco();
  const models = [createAuthoredSafetyStopMovement(catalog.movements[277]),
    makePumpCatchDrive(),createAuthoredSpringReturnBellHammerMovement(catalog.movements[419])];
  t.after(() => models.forEach(disposeMovementModel));
  const [a,b,c] = models.map(model => model.root.userData);
  const {source} = b, y = pixel => (source.center[1]-pixel)/source.scale;
  function check(solve, recording, free) {
    const track = ropeTrack(recording);
    const steps = Math.round(1/(solve.timestep*recording.fps));
    try {
      for (let frame=0; frame<=Math.round((track.end-solve.start)*recording.fps); frame++) {
        if (frame) for (let i=0; i<steps; i++) solve.step();
        const time = solve.start+frame/recording.fps;
        if (time < recording.start) continue;
        const values = track.sample(time), nodes = solve.state();
        const [x,y] = nodes[0], dx = nodes.at(-1)[0]-x, dy = nodes.at(-1)[1]-y;
        const h = Math.hypot(dx,dy);
        for (let i=1; i<nodes.length; i++) {
          const [u,v] = nodes[i];
          if (free) {
            const angle = Math.atan2(u-nodes[i-1][0],v-nodes[i-1][1]);
            near(Math.cos(angle-values[i-1]),1,1e-6);
          } else if (i < solve.count) {
            const s = values[2*i-2], offset = values[2*i-1];
            near(u,x+dx*s-dy*offset/h,4e-6);
            near(v,y+dy*s+dx*offset/h,4e-6);
          }
        }
      }
    } finally {
      solve.dispose();
    }
  }
  check(liftRope(mj,{length:a.geometry.ropeStubLength,radius:a.geometry.ropeRadius,
    eyeHeight:a.stateAtTime(0).ropeEye.y-a.geometry.platformTopY}),lift,true);
  check(pumpRope(mj,{...b.completeHardware,floor:y(source.base.top),bottom:y(source.base.bottom)}),pump,false);
  check(bellRope(mj,c),bell,false);
  check(bellTail(mj,c),tail,true);
});

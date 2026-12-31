import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {createAuthoredIntermittentMovement as create} from '../src/simulation/authored-intermittent.js';
import {surfacePoints,surfaceTriangles,solidSurface} from './helpers/solid-surface.mjs';
function audit() {
  const points = new Map(), solids = new Map(), triangles = new Map(), minima = {};
  let queries = 0;
  const check = (a, b, label, journal = false, dynamic = false) => {
    if (dynamic || !points.has(a.geometry)) points.set(a.geometry, surfacePoints(a.geometry));
    if (!solids.has(b.geometry)) solids.set(b.geometry, solidSurface(b.geometry));
    const solid = solids.get(b.geometry), matrix = b.matrixWorld.clone().invert().multiply(a.matrixWorld);
    const verify = point => {
      const gap = solid.signedDistance(point, .1); queries++;
      assert.ok(Number.isFinite(gap)); minima[label] = Math.min(minima[label] ?? .1, gap);
      assert.ok(gap >= -1e-5, `${label}: ${a.userData.role} -> ${b.userData.role}: ${gap}`);
      return gap;
    };
    let minimum = .1;
    for (const point of points.get(a.geometry)) minimum = Math.min(minimum, verify(point.clone().applyMatrix4(matrix)));
    // A long shaft's ends can lie beyond a thin journal. Intersect its actual
    // triangle edges with the journal's interior slices as well as vertices.
    if (journal) {
      if (!triangles.has(a.geometry)) triangles.set(a.geometry, surfaceTriangles(a.geometry));
      for (const triangle of triangles.get(a.geometry)) {
        const vertices = [triangle.a, triangle.b, triangle.c].map(p => p.clone().applyMatrix4(matrix));
        for (const axis of ['x', 'y', 'z']) for (const coordinate of [solid.box.min[axis] + 1e-6, (solid.box.min[axis] + solid.box.max[axis]) / 2, solid.box.max[axis] - 1e-6]) {
          for (let j = 0; j < 3; j++) {
            const a = vertices[j], b = vertices[(j + 1) % 3], t = (coordinate - a[axis]) / (b[axis] - a[axis]);
            if (t >= 0 && t <= 1) verify(a.clone().lerp(b, t));
          }
        }
      }
    }
    return minimum;
  };
  return { check, report: () => ({ queries, minima }) };
}

const shaftMesh=g=>g.userData.rotor.children.find(o=>o.isMesh);
test('235 stepped tappet and holding click reach the star plane and their noses clear it throughout',()=>{
 const m=create({id:235}),d=m.root.userData,b=d.blocks,wheel=b.ratchet.userData.body,a=audit();let driveGap=0,holdGap=0;
 // No cross-pins: each nose is the rounded end of its flat plate.
 assert.equal(b.tappetNose.isMesh,undefined);assert.equal(b.holdingClickNose.isMesh,undefined);
 for(let i=0;i<=128;i++){m.update(i/128*4);m.root.updateMatrixWorld(true);const s=d.kinematics,wheelBox=new THREE.Box3().setFromObject(wheel);
  for(const body of[b.tappetBody,b.holdingClickBody]){const box=new THREE.Box3().setFromObject(body);assert.ok(Math.abs(box.max.z-wheelBox.max.z)<1e-7);
    assert.ok(box.max.z - Math.max(box.min.z, wheelBox.min.z) > 0.115, 'finite working depth');a.check(body,wheel,'body/wheel');a.check(wheel,body,'wheel/body');}
  const drive=a.check(b.tappetBody,wheel,'tappet proximity'),hold=a.check(b.holdingClickBody,wheel,'holding proximity');
  if(s.driveContact){driveGap=Math.max(driveGap,drive);assert.ok(drive<.0015,`drive ${i} ${drive}`);}
  if(s.wheelDwelling){holdGap=Math.max(holdGap,hold);assert.ok(hold<.0015);assert.ok(s.holdingTorque>0);}
  for(const body of[b.carrierBody,b.ratchet.userData.hub])a.check(b.tappetBody,body,'tappet/hardware');
  for(const body of[b.carrierBody,b.tappetBody,b.ratchet.userData.hub])a.check(b.holdingClickBody,body,'holding/hardware');
 }
 console.log({driveGap,holdGap,...a.report()});
});
test('235 actual drive and seated holding surfaces transmit counterclockwise torque',()=>{
 const m=create({id:235}),d=m.root.userData,b=d.blocks;let minimum=Infinity;
 for(const q of[0,.04,.12,.2,.239,.3,.7]){m.update(q*4);m.root.updateMatrixWorld(true);const s=d.kinematics,c=s.driveContact??s.holdingClickState,world=new THREE.Vector3((c.point??c.profilePoint).x,(c.point??c.profilePoint).y,b.ratchet.position.z),local=world.clone().applyMatrix4(b.ratchet.userData.body.matrixWorld.clone().invert());let best=Infinity,normal;const p=new THREE.Vector3();
  for(const t of surfaceTriangles(b.ratchet.userData.body.geometry)){const gap=t.closestPointToPoint(local,p).distanceTo(local);if(gap<best){best=gap;normal=t.getNormal(new THREE.Vector3());}}
  normal.transformDirection(b.ratchet.userData.body.matrixWorld);const torque=-world.x*normal.y+world.y*normal.x;assert.ok(best<1e-6);assert.ok(torque>.1);minimum=Math.min(minimum,torque);
 }console.log({minimumCompressiveTorqueArm:minimum});
});
test('235 baked return and holding paths are continuous, finite and transfer to a seated click before dwell',()=>{
 const m=create({id:235}),d=m.root.userData;let previous,maxStep=0,min=Infinity;
 for(let i=0;i<=8192;i++){const s=d.stateAtCycleCoordinate(i/8192);min=Math.min(min,s.tappetClearance,s.holdingClickState.clearance);assert.ok(s.tappetClearance>.0003);assert.ok(s.holdingClickState.clearance>.0003);
  if(previous){const step=Math.max(Math.abs(s.tappetAngle-previous.tappetAngle),Math.abs(s.holdingClickAngle-previous.holdingClickAngle));maxStep=Math.max(maxStep,step);assert.ok(step<.003);}
  if(s.wheelDwelling){assert.equal(s.holdingClickDelta,0);assert.ok(s.holdingTorque>0);}
  previous=s;
 }console.log({minimumWorkingCircleGap:min,maxAngularStep:maxStep});assert.equal(d.dynamics.forceValidated,false);
});
test('235 actual carrier, tappet and holding journals clear finite pins',()=>{
 const m=create({id:235}),d=m.root.userData,b=d.blocks,a=audit();
 for(let i=0;i<=16;i++){m.update(i/16*4);m.root.updateMatrixWorld(true);
  for(const part of[b.carrierBody,b.carrierBearing])a.check(shaftMesh(b.carrierShaft),part,'carrier pivot',true);
  for(const part of[b.carrierBody,b.tappetBody,b.tappetHingeHub])a.check(d.workingParts.pin,part,'tappet hinge',true);
  for(const part of[b.holdingClickBody,b.holdingClickBearing])a.check(shaftMesh(b.holdingClickShaft),part,'holding pivot',true);
  a.check(shaftMesh(b.ratchetShaft),b.ratchet.userData.hub,'wheel hub',true);
 }console.log(a.report());
});
test('235 keeps stable rendered buffers, clear display settings and the six-tooth architecture',()=>{
 const m=create({id:235}),d=m.root.userData;const meshes=[];m.root.traverse(o=>{if(o.isMesh)meshes.push(o);});const buffers=meshes.map(o=>o.geometry.attributes.position.array);for(let i=0;i<=32;i++)m.update(i/32*4);
 meshes.forEach((o,i)=>{assert.equal(o.geometry.attributes.position.array,buffers[i]);assert.ok(o.castShadow);for(const mat of[].concat(o.material))assert.equal(mat.fog,false);});assert.equal(d.geometry.toothCount,6);assert.equal(d.hideGround,true);assert.ok(d.minimumDisplayCycleSeconds>=6);assert.ok(m.cameraDirection.z>15);
});

test('235 has one closed, stepped tappet with a recessed tail and a broad notched blade', () => {
  const m = create({id: 235});
  const {blocks: b, geometry: g} = m.root.userData;
  const geometry = b.tappetBody.geometry;
  const p = geometry.attributes.position, edges = new Map();
  const key = i => [p.getX(i), p.getY(i), p.getZ(i)].join(',');
  for (let i = 0; i < p.count; i++) {
    const from = key(i), to = key(i % 3 === 2 ? i - 2 : i + 1);
    const edge = from < to ? from + '/' + to : to + '/' + from;
    const list = edges.get(edge) ?? [];
    list.push(from < to ? 1 : -1);
    edges.set(edge, list);
  }
  for (const signs of edges.values()) {
    assert.equal(signs.length, 2, 'every edge bounds just two triangles');
    assert.equal(signs[0] + signs[1], 0, 'opposing winding');
  }

  // Cross sections in the rest frame of the arm, relative to the hinge.
  const field = solidSurface(geometry);
  const inside = (x, y, z) => field.signedDistance(new THREE.Vector3(x, y, z)
    .applyAxisAngle(new THREE.Vector3(0, 0, 1), -g.tappetRestRelativeAngle)) < 0;
  const {low, step, high} = geometry.userData.tappet;
  assert.ok(Math.abs(high - step - g.ratchetDepth) < 0.01, 'projection matches arm thickness');
  assert.ok(Math.abs(step - low - g.ratchetDepth) < 1e-8, 'same gauge behind');
  for (const z of [low + 0.002, step, high - 0.002]) {
    assert.ok(inside(1, -0.21, z) && inside(1, 0.21, z), 'full-depth projecting beak');
    assert.ok(!inside(1.35, -0.155, z) && inside(1.35, -0.03, z), 'open notch');
    assert.ok(inside(1.86, -0.45, z) && !inside(1.86, -0.22, z), 'narrow working tip');
  }
  assert.ok(!inside(0, 0, g.springPlaneZ), 'through bore');
  assert.ok(inside(0.18, 0, g.springPlaneZ) && !inside(0.18, 0, 0), 'eye behind arm');
  assert.ok(inside(-0.42, 0.39, g.springPlaneZ) && !inside(-0.42, 0.39, 0), 'spring lobe behind arm');
  const a = audit();
  for (let i = 0; i <= 64; i++) {
    m.update(4 * i / 64);
    m.root.updateMatrixWorld(true);
    const bounds = o => new THREE.Box3().setFromObject(o);
    const arm = bounds(b.carrierBody);
    for (const part of [b.ratchet.userData.body, b.holdingClickBody]) {
      assert.ok(Math.abs(bounds(part).min.z - arm.min.z) < 1e-7);
      assert.ok(Math.abs(bounds(part).max.z - arm.max.z) < 1e-7);
    }
    const spring = bounds(b.tappetSpring);
    assert.ok(Math.abs(spring.getCenter(new THREE.Vector3()).z - (b.tappet.position.z + g.springPlaneZ)) < 1e-6);
    assert.ok(Math.abs(arm.min.z - bounds(b.springClamp).max.z) < 1e-7);
    a.check(b.carrierBody, b.tappetBody, 'arm end / moving shoulder');
    a.check(b.tappetSpring.userData.mesh, b.tappetBody, 'spring / tail', false, true);
  }
});

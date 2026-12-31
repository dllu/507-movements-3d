import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createAuthoredIntermittentMovement as create} from '../src/simulation/authored-intermittent.js';
import {solidSurface,surfacePoints,surfaceTriangles} from './helpers/solid-surface.mjs';
const make=()=>create({id:237});
const pose=(m,p)=>{m.update((p-.25)*4);m.root.updateMatrixWorld(true);return m.root.userData.kinematics;};

test('237 full finite sphere clears actual teeth through drive, ramp, crest and drop',()=>{
  const m=make(),d=m.root.userData,b=d.blocks,teeth=b.crownWheel.userData.crownTeeth;
  const fields=teeth.map(t=>solidSurface(t.geometry));let minimum=Infinity,workingGap=0;
  for(let i=0;i<=1024;i++){
    const s=pose(m,i/1024), center=s.tipWorld.clone().applyMatrix4(b.crownWheel.userData.rotor.matrixWorld.clone().invert());
    const gap=Math.min(...fields.map(f=>f.signedDistance(center)))-d.geometry.pawlNoseRadius;
    minimum=Math.min(minimum,gap);assert.ok(gap>=-2e-8,`${i/1024}: ${gap}`);
    if(s.rampContactEngaged){
      const actual = b.crownWheel.userData.rotor.worldToLocal(s.rampPawlPoint.clone());
      const plateGap = Math.min(...fields.map(f => f.signedDistance(actual)));
      workingGap = Math.max(workingGap,plateGap);
      assert.ok(plateGap > .00019 && plateGap < .00021, `working gap ${plateGap}`);
    }
    if(s.driveEngaged)assert.ok(Math.abs(gap)<2e-8);
  }
  console.log({minimumFullSphereClearance:minimum,maximumWorkingRampGap:workingGap});
});

test('237 finite curved shoulder and rendered nose clear tooth solids',()=>{
  const m=make(),b=m.root.userData.blocks,teeth=b.crownWheel.userData.crownTeeth;
  const fields=teeth.map(t=>solidSurface(t.geometry));let bodyGap=Infinity,noseGap=Infinity;
  for(let i=0;i<=64;i++){
    pose(m,i/64);
    for(const part of [b.pawlBody,b.pawlNose]){
      const transform=b.crownWheel.userData.rotor.matrixWorld.clone().invert().multiply(part.matrixWorld);
      for(const p of surfacePoints(part.geometry)){
        const q=p.clone().applyMatrix4(transform),gap=Math.min(...fields.map(f=>f.signedDistance(q,.1)));
        if(part===b.pawlBody)bodyGap=Math.min(bodyGap,gap);else noseGap=Math.min(noseGap,gap);
        assert.ok(gap>-2e-8,`${part.userData.role} phase ${i/64}: ${gap}`);
      }
    }
  }
  // The pawl is one curved plate whose rounded end is the working nose: no
  // separate ball is drawn, and the plate itself comes to the teeth.
  assert.equal(b.pawlNose.visible,false);assert.ok(bodyGap<.005);console.log({bodyGap,renderedNoseGap:noseGap});
});

test('237 actual drive face gives clockwise torque and ramp normal lifts the radial hinge',()=>{
  const m=make(),d=m.root.userData,b=d.blocks,triangles=b.crownWheel.userData.crownTeeth.flatMap(t=>surfaceTriangles(t.geometry));
  const near=new THREE.Vector3(),closest=new THREE.Vector3();let minimumDriveMoment=Infinity,minimumRampLiftMoment=Infinity;
  // Sample the actual material point on the inner cheek. The central
  // round witness is used only for driving on the radial face.
  const body = solidSurface(b.pawlBody.geometry);
  let rampSamples = 0;
  for (const phase of [.10,.15,.30,.40,.49,.55,.60,.65,.70,.75,.95]) {
    const s = pose(m, phase), rotor = b.crownWheel.userData.rotor;
    const point = s.driveEngaged ? s.tipWorld : s.rampPawlPoint;
    const center = rotor.worldToLocal(point.clone());
    let distance = Infinity, normal;
    for (const triangle of triangles) {
      triangle.closestPointToPoint(center, near);
      const value = near.distanceTo(center);
      if (value < distance) { distance = value; closest.copy(near); normal = triangle.getNormal(new THREE.Vector3()); }
    }
    const force = center.clone().sub(closest).normalize();
    if (s.driveEngaged) {
      assert.ok(force.dot(normal) > .99999);
      const moment = -(closest.x * force.y - closest.y * force.x);
      assert.ok(moment < -1.5);
      minimumDriveMoment = Math.min(minimumDriveMoment, -moment);
      assert.ok(body.distance(b.pawlBody.worldToLocal(s.driveFaceWorld.clone())) < 1e-7);
    } else {
      rampSamples++;
      assert.ok(body.distance(b.pawlBody.worldToLocal(point.clone())) < 1e-7);
      assert.ok(distance < .00021 && force.dot(normal) > .999);
      const n = force.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), s.wheelAngle - s.armAngle);
      const r = b.arm.userData.rotor.worldToLocal(point.clone());
      const liftMoment = n.y * (r.z - b.pawl.position.z) - n.z * (r.y - b.pawl.position.y);
      assert.ok(liftMoment > .38, `lift arm ${liftMoment}`);
      minimumRampLiftMoment = Math.min(minimumRampLiftMoment, liftMoment);
    }
  }
  assert.equal(rampSamples, 8);
  console.log({minimumClockwiseDriveMoment:minimumDriveMoment,minimumRampLiftMoment,rampSamples});
});

test('237 radial eye, curved body and output bores clear actual shafts',()=>{
  const m=make(),d=m.root.userData,b=d.blocks;
  const eye=solidSurface(b.pawlHingeRing.geometry),body=solidSurface(b.pawlBody.geometry),disk=solidSurface(b.crownWheelBody.geometry);
  for(let i=0;i<64;i++){
    const a=i*Math.PI/32,x=.1*Math.cos(a),y=.1*Math.sin(a);
    assert.ok(eye.signedDistance(new THREE.Vector3(x,y,0))>.0038);
    assert.ok(body.signedDistance(new THREE.Vector3(0,x,y))>.003);
    assert.ok(disk.signedDistance(new THREE.Vector3(x,y,-.25))>.0038);
  }
  assert.ok(b.armBody.geometry.parameters.radiusTop < b.pawlHingeBarrel.geometry.parameters.radiusTop);
  for(const phase of [0,.25,.5,.75]){
    pose(m,phase);const eyeCenter=b.pawlHingeRing.getWorldPosition(new THREE.Vector3()),pinCenter=b.pawlHingeBarrel.getWorldPosition(new THREE.Vector3());assert.ok(eyeCenter.distanceTo(pinCenter)<1e-14);
  }
});

test('237 baked return is C1, finite geometry is stable, and full-cycle vertices fit',()=>{
  const m=make(),d=m.root.userData,snapshot=()=>{const out=[];m.root.traverse(o=>out.push([o,o.geometry]));return out;},before=snapshot(),p=new THREE.Vector3();
  for(let i=0;i<=64;i++){
    pose(m,i/64);d.stateAtTime(i*.031);
    m.root.traverse(o=>{if(!o.isMesh||!o.visible)return;assert.equal(o.material.fog,false);for(let j=0;j<o.geometry.attributes.position.count;j++){p.fromBufferAttribute(o.geometry.attributes.position,j).applyMatrix4(o.matrixWorld);assert.ok(d.cameraFitBounds.containsPoint(p));}});
  }
  for(const phase of [0,.5,d.timeline.rampContactPhase,d.timeline.faceReleasePhase,1]){
    const a=d.stateAtCycleCoordinate(phase-1e-8),b=d.stateAtCycleCoordinate(phase+1e-8);
    assert.ok(a.tipWorld.distanceTo(b.tipWorld)<2e-7);assert.ok(Math.abs(a.pawlLiftAngularSpeed-b.pawlLiftAngularSpeed)<.001);
  }
  assert.deepEqual(snapshot(),before);assert.equal(d.hideGround,true);assert.equal(d.minimumDisplayCycleSeconds,4);assert.match(d.reconstructionNote,/not dynamically solved/);
  assert.equal(d.blocks.crownWheelBody.material.flatShading,false);assert.equal(d.blocks.crownWheel.userData.crownTeeth[0].material.flatShading,false);
});

test('237 the full toe stays over the toothed rim, including at maximum lift', () => {
  const model = make(), {blocks: b, geometry: g, timeline} = model.root.userData;
  assert.equal(g.toothCount, 24);
  assert.ok(g.pawlLength < .56 && g.armPivotHeight <= .51);
  const points = surfacePoints(b.pawlBody.geometry);
  const cap = points.filter(p => p.z <= g.pawlTipVertical + 1e-7);
  assert.ok(cap.length > 50);
  const width = new THREE.Box3().setFromPoints(cap).getSize(new THREE.Vector3()).x;
  assert.ok(width > .10 && width < g.wheelOuterRadius - g.wheelInnerRadius);
  const q = new THREE.Vector3();
  let inner = Infinity, outer = Infinity;
  for (const phase of [timeline.faceReleasePhase, ...Array.from({length:513}, (_,i) => i/512)]) {
    const state = pose(model, phase);
    const toWheel = b.crownWheel.userData.rotor.matrixWorld.clone().invert().multiply(b.pawlBody.matrixWorld);
    for (const p of points) {
      q.copy(p).applyMatrix4(toWheel);
      // Include the whole cap, even while above the crest, and the part
      // of either flank that could reach the teeth at this phase.
      if (p.z > g.pawlTipVertical + 1e-7 && q.z > g.wheelTipHeight) continue;
      const radius = Math.hypot(q.x, q.y);
      inner = Math.min(inner, radius - g.wheelInnerRadius);
      outer = Math.min(outer, g.wheelOuterRadius - radius);
    }
    assert.ok(state.tipGeometry.radius + g.pawlNoseRadius < g.wheelOuterRadius);
    assert.ok(state.tipGeometry.radius - g.pawlNoseRadius > g.wheelInnerRadius);
  }
  assert.ok(inner > .005 && outer > .002, `inner margin ${inner}, outer margin ${outer}`);
  console.log({width, inner, outer});
});

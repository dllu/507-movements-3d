import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {createAuthoredReedEscapementMovement as make} from '../src/simulation/authored-reed-escapements.js';
import {reed396ContactBake as bake} from '../src/simulation/baked/reed-396-contact.js';
import {reed396,reed396Profiles,reed396Pose,reed396Obstacles,reed396Contact} from '../src/simulation/reed-396-contact.js';
import {solidSurface,surfacePoints} from './helpers/solid-surface.mjs';
function audit(){const cache=new Map();let minimum=Infinity,queries=0;const get=m=>{if(!cache.has(m.geometry))cache.set(m.geometry,{points:surfacePoints(m.geometry),solid:solidSurface(m.geometry)});return cache.get(m.geometry)};const one=(a,b)=>{const mat=b.matrixWorld.clone().invert().multiply(a.matrixWorld);let min=Infinity;for(const p of get(a).points){const gap=get(b).solid.signedDistance(p.clone().applyMatrix4(mat),.15);queries++;min=Math.min(min,gap)}minimum=Math.min(minimum,min);return min};return{both:(a,b)=>Math.min(one(a,b),one(b,a)),one,report:()=>({minimum,queries})};}
test('396 actual pallet solids, necks and bored journals clear at shifted poses and a later tooth cycle',()=>{
 const m=make({id:396}),d=m.root.userData,b=d.blocks,p=d.workingParts396,x=audit(),rim=b.escapeWheel.userData.toothedRim;
 const times=[...Array.from({length:129},(_,i)=>8*(i+.371)/129),...Array.from({length:17},(_,i)=>3.064+i*.00113)];
 for(const t of times){m.update(t);m.root.updateMatrixWorld(true);for(const pallet of[b.palletF,b.palletG,b.chronometerPalletJ,...p.palletNecks,p.directBridge])assert.ok(x.both(pallet,rim)>-2e-5,`${pallet.userData.role}@${t}`);for(const {boss,shaft}of p.bearingParts)assert.ok(x.both(boss,shaft)>-2e-6,`journal@${t}`);}
 console.log(x.report());
});
test('396 interpolation stays in the finite admissible region between bake knots',()=>{
 const m=make({id:396}),d=m.root.userData,p=reed396Profiles();let min=Infinity,maxJump=0;
 for(let i=0;i<bake.samples.length-1;i++){for(const offset of[.211,.739]){const t=bake.times[i]+offset*(bake.times[i+1]-bake.times[i]),s=d.stateAtTime(t),c=reed396Contact(s.wheelAngle,reed396Obstacles(s,p.pallets),p.teeth);min=Math.min(min,c.gap);assert.ok(c.gap> -2e-6,`${t}: ${c.gap}`);assert.ok(s.wheelAngularSpeed<=1e-10);}maxJump=Math.max(maxJump,Math.abs(bake.samples[i+1][0]-bake.samples[i][0]));}
 // Knots are 1/1024 s apart; the unloaded wheel drops at most freeDropSpeed per unit time.
 assert.ok(maxJump<=reed396.freeDropSpeed*reed396.period/4096+1e-12,`${maxJump}`);console.log({offKnotMinimum:min,maxKnotStep:maxJump});
});
test('396 actual finite contact normals resist the wheel and assist G and J',()=>{
 const p=reed396Profiles(),m=make({id:396}),d=m.root.userData,stats={G:{count:0,minWheel:Infinity,minPower:Infinity},J:{count:0,minWheel:Infinity,minPower:Infinity}};
 for(let i=1;i<bake.samples.length-1;i++){const t=bake.times[i],s=d.stateAtTime(t);if(!s.impulseActive)continue;const c=reed396Contact(s.wheelAngle,reed396Obstacles(s,p.pallets),p.teeth),[x,y]=c.point,[nx,ny]=c.normal,name=s.finiteContactPallet,center=name==='J'?reed396.balanceCenter:reed396.leverPivot,torque=-((x-center)*ny-y*nx),speed=name==='J'?s.balanceAngularSpeed:s.leverAngularSpeed,st=stats[name];assert.ok(Math.abs(c.gap)<2e-7);assert.ok(x*ny-y*nx>.5);assert.ok(torque*speed>=-1e-10);st.count++;st.minWheel=Math.min(st.minWheel,x*ny-y*nx);st.minPower=Math.min(st.minPower,torque*speed);}
 assert.ok(stats.G.count>50);assert.ok(stats.J.count>=5);assert.equal(d.dynamics.forkContactSolved,false);console.log(stats);
});
test('396 the anchor and pallet j are single plates in the wheel plane; webs and spokes join their rims',()=>{
 const m=make({id:396}),d=m.root.userData,b=d.blocks,p=d.workingParts396,x=audit();m.update(0);m.root.updateMatrixWorld(true);
 // No hidden necks, pins or cross-pieces: g, f and h are one extruded plate.
 assert.equal(b.palletF,b.palletG);assert.equal(p.palletNecks.length,0);
 assert.equal(b.lever.children.filter(o=>/pallet|crosspiece|depth-attachment/.test(o.userData.role??'')&&!/^white/.test(o.userData.role)).length,1);
 const anchor=b.palletG.geometry.userData.plate;assert.equal(anchor.polygons.length,1);assert.deepEqual([anchor.low,anchor.high],[-.08,.08]);
 const j=b.chronometerPalletJ.geometry.userData.plate;assert.equal(j.polygons.length,1);
 // The anchor is bored for staff c and the staff passes through it.
 assert.ok(x.both(b.palletG,b.lever.userData.pivotHub)>-1e-6);
 for(const web of p.webs){assert.ok(x.both(web,b.escapeWheel.userData.toothedRim)<1e-6);assert.ok(x.both(web,b.escapeWheel.userData.hub)<1e-6);}
 // Balance B is Brown's plain rim: no arms or spokes. An opaque beaded rim
 // and hub, joined by a thin see-through web sunk into both.
 assert.equal(b.balance.children.filter(o=>/arm-to-staff|spoke/.test(o.userData.role??'')).length,0);
 const {rim:bRim,rimHub,rimWeb}=b.balance.userData;
 assert.equal(rimWeb.userData.seeThrough,true);assert.equal(rimWeb.castShadow,false);
 assert.ok(!bRim.userData.seeThrough&&!rimHub.userData.seeThrough&&bRim.castShadow&&rimHub.castShadow);
 const webProfile=rimWeb.geometry.userData.outerProfile,rimProfile=bRim.geometry.userData.outerProfile;
 const rimBore=bRim.geometry.userData.boreRadius,webOuter=webProfile[0].radial,webAxial=webProfile.map(q=>q.axial);
 assert.ok(webOuter>rimBore+.02&&rimWeb.geometry.userData.boreRadius<.30-.01,'web sunk into rim and hub');
 const rimAxial=rimProfile.map(q=>q.axial);assert.ok(Math.min(...webAxial)>Math.min(...rimAxial)+1e-3&&Math.max(...webAxial)<Math.max(...rimAxial),'web faces off the rim faces');
 // Rim, hub and web clear staff b's rear bearing and standard (both left off by presentation).
 for(const part of [bRim,rimHub,rimWeb]){assert.ok(x.both(part,p.bearingParts[1].boss)>.02);assert.ok(x.both(part,p.bearingParts[1].post)>.02);}
 for(const {boss,post}of p.bearingParts)assert.ok(x.both(boss,post)<1e-6);
});
test('396 roller pin i stays in the slot of fork e and never cuts it',()=>{
 const m=make({id:396}),d=m.root.userData,b=d.blocks,x=audit(),fork=b.lever.userData.forkProngs[0];let engaged=0,minGap=Infinity;
 for(let i=0;i<=1600;i++){const t=4*i/1600;m.update(t);m.root.updateMatrixWorld(true);const s=d.stateAtTime(t);
  const gap=x.both(b.rollerPin,fork);minGap=Math.min(minGap,gap);assert.ok(gap>-1e-5,`pin into fork at ${t}: ${gap}`);
  if(s.forkEngaged){engaged++;const local=b.lever.worldToLocal(b.rollerPin.getWorldPosition(new THREE.Vector3()));assert.ok(Math.abs(local.y)<1e-6,`pin on slot centre at ${t}`);}
 }
 assert.ok(engaged>200);console.log({engaged,minGap});
});
test('396 one-tooth indexing, finite contact metadata and retained buffers survive repeated cycles',()=>{
 const m=make({id:396}),d=m.root.userData,objects=[];m.root.traverse(o=>{if(o.isMesh)objects.push([o,o.geometry.attributes.position.array])});
 for(let i=0;i<129;i++){const t=8*i/128+.017,s=d.stateAtTime(t),next=d.stateAtTime(t+4);assert.ok(Math.abs(next.wheelAngle-s.wheelAngle+Math.PI/6)<1e-12);m.update(t);assert.equal(d.blocks.escapeWheel.rotation.z,s.wheelAngle);assert.equal(d.contacts.wheelLock.active,s.stableLock);assert.equal(d.contacts.leverImpulseG.active,s.leverImpulseActive);assert.equal(d.contacts.directChronometerImpulseJ.active,s.directImpulseActive);}
 for(const [o,array]of objects){assert.equal(o.geometry.attributes.position.array,array);assert.equal(o.castShadow,!o.userData.seeThrough);for(const mat of [].concat(o.material))assert.equal(mat.fog,false);}
 assert.equal(d.hideGround,true);assert.equal(d.minimumDisplayCycleSeconds,6);assert.ok(m.cameraDirection.z>15);assert.equal(d.workingParts396.webs.length,0);
 for(const t of [0,4,8]){const l=d.stateAtTime(t-1e-9),r=d.stateAtTime(t+1e-9);assert.ok(Math.abs(l.wheelAngle-r.wheelAngle)<1e-10);}
});
test('396 keeps Brown’s proportions: balance staff 1.8 tip radii out, rim 1.6 tip radii, slender wheel rim and crossings',()=>{
 const m=make({id:396}),d=m.root.userData,g=d.geometry,b=d.blocks;
 const tip=g.wheelToothTipRadius,distance=-g.balanceCenter.x;
 // Plate: staff b 166 px from staff a, balance rim 149 px, tooth tips 91 px.
 assert.ok(Math.abs(distance/tip-166/91)<.03,`staff spacing ${distance/tip}`);
 const rim=b.balance.userData.rim.geometry;rim.computeBoundingBox();const rimOuter=rim.boundingBox.max.x;
 assert.ok(Math.abs(rimOuter/tip-149/91)<.03,`rim ${rimOuter/tip}`);
 // The rim clears escape-wheel staff a and its boss.
 assert.ok(distance-rimOuter>.26,`rim clears staff a by ${distance-rimOuter}`);
 // The wheel's plain rim is about one tooth deep.
 assert.ok(g.wheelRootRadius-g.wheelInnerRadius<=tip-g.wheelRootRadius,`rim ${g.wheelRootRadius-g.wheelInnerRadius}`);
 // Crossing arms: narrower than 0.3 anywhere outside the hub.
 const plate=b.escapeWheel.userData.toothedRim.geometry.userData.plate;assert.equal(plate.polygons.length,1);
 for(const radius of [.6,.9,1.2]){let inside=0,count=0;for(let k=0;k<3600;k++){const a=2*Math.PI*k/3600,p=[radius*Math.cos(a),radius*Math.sin(a)];const hit=plate.polygons[0].reduce((acc,ring,ri)=>{let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [xi,yi]=ring[i],[xj,yj]=ring[j];if((yi>p[1])!==(yj>p[1])&&p[0]<(xj-xi)*(p[1]-yi)/(yj-yi)+xi)c=!c;}return ri===0?c:acc&&!c;},false);if(hit)inside++;count++;}
  const arcWidth=2*Math.PI*radius*inside/count/3;assert.ok(arcWidth<.3,`crossing arm ${arcWidth} at r ${radius}`);}
});

test('396 F holds without driving the lever, then the tooth drops clear to J', () => {
  const { root } = make({ id: 396 });
  const { stateAtTime, dynamics } = root.userData;
  const { pallets, teeth } = reed396Profiles();
  const hold = stateAtTime(2).wheelAngle;
  const sequence = [];
  let moving = 0;
  for (let i = 0; i < bake.samples.length; ++i) {
    const [angle, mode] = bake.samples[i];
    if (sequence.at(-1) !== mode) sequence.push(mode);
    if (mode !== 2) continue;
    assert.ok(Math.abs(angle - hold) < 1e-8, 'wheel moves on detent F');
    const s = stateAtTime(bake.times[i]);
    if (Math.abs(s.leverAngularSpeed) < 1e-6) continue;
    const c = reed396Contact(angle, reed396Obstacles(s, pallets), teeth);
    const [x, y] = c.point, [nx, ny] = c.normal;
    assert.equal(c.pallet, 1);
    assert.ok(Math.abs(c.gap) < 2e-7);
    assert.ok(x * ny - y * nx > 0.5, 'tooth is held against the train');
    // The reaction follows a radius to staff c, up to the chord error
    // of the discretised lock. The old back edge had a moment above 1.
    assert.ok(Math.abs((x - reed396.leverPivot) * ny - y * nx) < 0.0003);
    assert.equal(s.impulseActive, false);
    moving++;
  }
  assert.ok(moving > 500);
  assert.deepEqual(sequence, [1, 0, 2, 0, 3, 0, 1]);
  assert.equal(dynamics.detentOnlyFQualified, true);
  assert.equal(dynamics.passiveForcesSolved, false);
});

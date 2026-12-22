import { sectorGeometry } from '../src/simulation/variable-sector-parts.js';
import fs from'node:fs';import{createHash}from'node:crypto';import*as THREE from'three';import{createAuthoredEllipticalIdlerGearMovement as idler}from'../src/simulation/authored-elliptical-idler-gears.js';import{createAuthoredSteppedSectorGearMovement as sectors}from'../src/simulation/authored-stepped-sector-gears.js';
const c=JSON.parse(fs.readFileSync('src/data/movements.json')).movements;
const project=meshes=>meshes.filter(m=>m.visible).flatMap(mesh=>{mesh.updateMatrix();const g=mesh.geometry,p=g.attributes.position,index=g.index,result=[];for(let i=0;i<(index?.count??p.count);i+=3){const t=[0,1,2].map(j=>new THREE.Vector3().fromBufferAttribute(p,index?index.getX(i+j):i+j).applyMatrix4(mesh.matrix));if(Math.abs((t[1].x-t[0].x)*(t[2].y-t[0].y)-(t[2].x-t[0].x)*(t[1].y-t[0].y))>1e-13)result.push(t.map(v=>[v.x,v.y]));}return result;});
const rows=[];
for(const id of[221,222,223]){const model=(id===223?sectors:idler)(c[id-1]),u=model.root.userData,b=u.blocks,period=u.transmission.driverCyclePeriod;
 const pairs=id===221?[[b.driverAssembly,b.compoundPinion],[b.outputGear,b.compoundOuterGear]]:id===222?[[b.driverGear,b.idlerGear],[b.outputGear,b.idlerGear]]:b.driverSectors.map((s,i)=>[s,b.outputSectors[i]]);
 const objects=[...new Set(pairs.flat())],parts=objects.map(gear=>{const rotor=gear.userData.rotor??gear,meshes=id===223?gear.children:gear===b.driverAssembly?[b.driverBody,...b.driverTeeth]:[rotor.children[0]];return{role:gear.userData.role,triangles:project(meshes)};});
 const transform=(a,b)=>{const e=(a.userData.rotor??a).matrixWorld.clone().invert().multiply((b.userData.rotor??b).matrixWorld).elements;return[e[0],e[4],e[1],e[5],e[12],e[13]];};
 const times=Array.from({length:513},(_,i)=>period*(i===512?1:(i+.371)/512));if(id===223)for(let quarter=0;quarter<=4;quarter++)for(const offset of[-.001,-.0001,0,.0001,.001])times.push(period*(quarter/4+offset));
 const poses=times.map(time=>{model.update(time);model.root.updateMatrixWorld(true);return{phase:time/period,active:id===223?u.kinematics.activePairIndex:null,transforms:pairs.map(([a,b])=>transform(a,b))};});
 const row={id,period,parts,pairs:pairs.map(pair=>pair.map(o=>objects.indexOf(o))),poses};
 if(id===221){row.blank=Array.from({length:1024},(_,i)=>{const p=u.profileAtParameter(i*2*Math.PI/1024);return p.point.clone().addScaledVector(p.outwardNormal,.9*u.geometry.module).toArray();});row.generationPoses=Array.from({length:4097},(_,i)=>{model.update(period*i/4096);model.root.updateMatrixWorld(true);return transform(b.driverAssembly,b.compoundPinion);});}
 if(id===223)row.generationParts=objects.map(gear=>{
   const blank = new THREE.Mesh(sectorGeometry(gear.userData), gear.children[0].material);
   const triangles = project([blank]);
   blank.geometry.dispose();
   return {triangles};
 });
 if(id===223)row.generationPoses=Array.from({length:32769},(_,i)=>{model.update(period*i/32768);model.root.updateMatrixWorld(true);return pairs.map(([a,b])=>transform(a,b));});
 rows.push(row);
}
const files=['src/simulation/authored-elliptical-idler-gears.js','src/simulation/authored-stepped-sector-gears.js','src/simulation/variable-idler-gear-parts.js','src/simulation/generated-elliptical-idler-profile.js','src/simulation/band-epicyclic-geometry.js','src/simulation/primitives.js','src/simulation/variable-sector-parts.js','src/simulation/generated-stepped-sector-relief.js','src/simulation/bored-lathe-geometry.js','src/simulation/bored-planar-link.js','src/simulation/smooth-extrusion.js','scripts/generate-stepped-sector-relief.py','scripts/smooth_profile_ease.py','scripts/review-variable-idler-contact.py','scripts/export-variable-idler-contact.mjs'];
fs.writeFileSync('/dev/shm/variable-idler-contact.json',JSON.stringify({sources:files.map(file=>({file,sha256:createHash('sha256').update(fs.readFileSync(file)).digest('hex')})),rows}));

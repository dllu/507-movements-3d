import * as THREE from 'three';
import {circle,poly,plate,polygonClipping as clip} from './finite-plate-geometry.js';
import {boredCylinderGeometry} from './piston-guide-parts.js';
import {markShadows} from './primitives.js';

const replace=(mesh,geometry)=>{mesh.geometry.dispose();mesh.geometry=geometry;};
export function correctGearFingerStop(model){
  const {root,update}=model,d=root.userData,b=d.blocks,g=d.geometry;
  const workingSupports=[];
  for(const [index,key] of ['driven','driver'].entries()){
    const assembly=b[`${key}Assembly`],bore=g[`${key}BoreLocal`],center=g[`${key}Center`];
    // Keep the source's stop faces in the same common plane, without bevel
    // growth. The square passage continues through gear, finger and clamp hub.
    // p93: the finger stood 0.075 proud of its gear face on the clamping hub
    // alone; run it down to 0.016 above the face, the running margin it keeps
    // over the opposing gear's face where it sweeps across it, so it reads as
    // lying on its gear. Its top and the stop plane are unchanged.
    const fingerBottom=g.gearDepth/2+.016-assembly.fingerBody.position.z;
    replace(assembly.fingerBody,plate(clip.difference(poly(g[`${key}FingerLocal`].map(p=>p.toArray())),poly(bore.map(p=>p.toArray()))),fingerBottom,g.fingerDepth/2));
    replace(assembly.hub,plate(clip.difference(poly(circle([0,0],.73,96)),poly(bore.map(p=>p.toArray()))),-.17,g.fingerPlaneZ));
    assembly.hub.rotation.set(0,0,0);assembly.hub.position.z=0;
    // Exact keyed shape instead of an axis-aligned block floating in the hole.
    const arbor=b.squareArbors[index===0?1:0];
    const keyed=bore.map(p=>p.clone().multiplyScalar(.998));
    replace(arbor,plate(clip.difference(poly(keyed.map(p=>p.toArray())),poly(circle([0,0],.124,96))),-.18,.72));
    arbor.position.z=0;
    assembly.boreRing.visible=false;
    // Brown outlines each solid teardrop over its wheel; a darker, fully
    // opaque shade keeps the finger legible against the same-coloured gear
    // face (a light tint read as a translucent ghost cone).
    assembly.fingerBody.material.color.lerp(new THREE.Color(0x151a1c),.38);
    assembly.fingerBody.material.transparent=false;assembly.fingerBody.material.opacity=1;
    // Brown draws no rate index on the fingers.
    assembly.motionIndex.visible=false;
    const old=b.uprights[index];old.visible=false;
    const shape=clip.difference(clip.union(poly([[-.075,-4.25],[.075,-4.25],[.075,0],[-.075,0]]),poly(circle([0,0],.30,96))),poly(circle([0,0],.124,96)));
    const support=new THREE.Mesh(plate(shape,-.09,.09),old.children[0].material);
    support.position.set(center.x,center.y,-.82);support.userData.role=`${key}-bored-fixed-support`;root.add(support);workingSupports.push(support);
    replace(b.bearings[index],boredCylinderGeometry(.24,.124,.16).rotateX(Math.PI/2));
  }
  // This sphere claimed a unique pitch contact while rotating teeth pass it.
  // Rotation indexes already make the constant gear ratio visible.
  b.gearMeshMarker.visible=false;
  b.forwardContactMarker.position.z+=.01;
  b.reverseContactMarker.position.z+=.01;
  d.workingSupports=workingSupports;
  d.reconstructionNote = 'The 10- and 12-tooth wheels keep the original animation’s pitch circles and phases. Short 20° involutes and rounded roots give continuous mesh while retaining the broad tooth tips in the engraving. The two fingers have round bosses and tangent sides. Their reach and angles are chosen so just one encounter per six input turns blocks rotation. The demonstration reverses at each stop. Speed and reversal are prescribed. The keyed joints and hidden supports are inferred, and the model neglects backlash, impact and elastic deflection.';
  d.hideGround=true;d.minimumDisplayCycleSeconds=d.timeline.demonstrationPeriod;
  root.traverse(o=>{for(const m of[].concat(o.material??[]))m.fog=false;});
  const bounds=new THREE.Box3(),point=new THREE.Vector3();
  for(let i=0;i<=48;i++){
    update(d.timeline.demonstrationPeriod*i/48);root.updateMatrixWorld(true);
    root.traverseVisible(o=>{const p=o.geometry?.attributes.position;if(p)for(let j=0;j<p.count;j++)bounds.expandByPoint(point.fromBufferAttribute(p,j).applyMatrix4(o.matrixWorld));});
  }
  update(0);d.cameraFitBounds=bounds.expandByScalar(.025);d.cameraDistanceScale=1.02;d.cameraFov=12;
  model.cameraDirection=new THREE.Vector3(.7,.6,16);markShadows(root);return model;
}

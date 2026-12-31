import * as THREE from 'three';
import {boredLatheGeometry} from './bored-lathe-geometry.js';
import {addDrawingBoard} from './drawing-board-parts.js';
const turn=2*Math.PI,cordRadius=.012,pencilRadius=.085,cordZ0=-.042,cordZ1=.158;
// Untone-mapped board colour that shades to the scene paper (0xf3f0e9) under
// the default key light, so the board's face reads as Brown's page.
const BOARD_PAGE_TINT=0xe8e5e5;
// External tangents with a fixed clockwise winding sense. Lifting the
// attachment heights monotonically along the unfolded path separates strands.
function tangent(a,ra,b,rb){const d=b.clone().sub(a),length=d.length(),e=d.multiplyScalar(1/length),k=(ra-rb)/length,h=Math.sqrt(1-k*k),normal=new THREE.Vector2(e.x*k-e.y*h,e.y*k+e.x*h);return{start:a.clone().addScaledVector(normal,ra),end:b.clone().addScaledVector(normal,rb),normal,length:Math.sqrt(length*length-(ra-rb)**2)};}
export function hyperbolaCordPath(state){
 const first=tangent(state.lowerFocus,.07+cordRadius,state.pencilPoint,pencilRadius+cordRadius+.0002),second=tangent(state.pencilPoint,pencilRadius+cordRadius+.0002,state.ruleEnd,.075+cordRadius),angle=Math.atan2(first.normal.y,first.normal.x),last=Math.atan2(second.normal.y,second.normal.x),sweep=-((angle-last+turn)%turn),arcLength=-sweep*(pencilRadius+cordRadius+.0002),planarLength=first.length+arcLength+second.length;
 const z1=cordZ0+(cordZ1-cordZ0)*first.length/planarLength,z2=cordZ0+(cordZ1-cordZ0)*(first.length+arcLength)/planarLength;
 return{first,second,angle,sweep,z1,z2,arcLength,planarLength,visibleLength:Math.hypot(planarLength,cordZ1-cordZ0),radius:pencilRadius+cordRadius+.0002,start:new THREE.Vector3(first.start.x,first.start.y,cordZ0),entry:new THREE.Vector3(first.end.x,first.end.y,z1),exit:new THREE.Vector3(second.start.x,second.start.y,z2),end:new THREE.Vector3(second.end.x,second.end.y,cordZ1)};
}
function wrapGeometry(){const geometry=new THREE.BufferGeometry(),positions=new Float32Array(65*9*3),indices=[];for(let i=0;i<64;i++)for(let j=0;j<8;j++){let a=i*9+j,b=a+9;indices.push(a,a+1,b,b,a+1,b+1);}geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));geometry.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(positions.length),3));geometry.setIndex(indices);return geometry;}
export function installHyperbolaFiniteGeometry(root){
 // Move both ends of the cord together so the helical winding and
 // strand clearance at the vertex are unchanged. The rule passes just
 // above the wrap, leaving room underneath for the anchor bridge.
 const b=root.userData.blocks,ruleZ=.255,shift=-.195,half=.05;
 const replace=(mesh,geometry)=>{mesh.geometry.dispose();mesh.geometry=geometry;};
 b.board.visible=false;b.boardFrame.visible=false;b.lowerThreadLoop.visible=false;
 b.rule.position.z=ruleZ;
 b.ruleBody.position.x=shift;
 replace(b.ruleBody,new THREE.BoxGeometry(.22,root.userData.geometry.ruleLength,2*half));
 for(const tick of b.ruleTicks){tick.position.x=shift;tick.position.z=half+.011;}
 b.ruleEndCap.position.x=-.215;
 replace(b.ruleEndCap,new THREE.BoxGeometry(.26,.18,.11));
 const eye=new THREE.Mesh(boredLatheGeometry([{radial:.14,axial:-half},{radial:.14,axial:half}],.074,64).rotateX(Math.PI/2),b.ruleBody.material);
 eye.userData.role='bored-upper-focus-rule-eye';b.rule.add(eye);b.ruleEye=eye;
 // The brass collars seat on the board. A narrower neck fits each blind
 // socket. Both pins stop just beyond the part they carry.
 for(const [pin,top] of [[b.upperFocusPin,ruleZ+half+.012],[b.lowerFocusPin,cordZ0+.036]]){
  const back=-.24;
  replace(pin.collar,boredLatheGeometry([
   {axial:-.244,radial:.169},{axial:-.17,radial:.169},
   {axial:-.17,radial:.175},{axial:-.087,radial:.175},
  ],.071,64));
  pin.collar.position.z=-pin.group.position.z;
  replace(pin.axle,new THREE.CylinderGeometry(.07,.07,top-back,32));
  pin.axle.position.z=(top+back)/2-pin.group.position.z;
  pin.cap.position.z=top-pin.group.position.z;
 }
 b.threadAnchor.position.z=cordZ1-ruleZ;
 const bridge=new THREE.Mesh(new THREE.BoxGeometry(.23,.055,.025),b.ruleBody.material);
 bridge.position.set(-.115,-root.userData.geometry.ruleLength,-.0675);
 b.rule.add(bridge);b.anchorBridge=[bridge];
 const find=role=>b.pencil.children.find(o=>o.userData.role===role),barrel=find('moving-pencil-barrel'),cone=find('moving-pencil-conical-tip'),point=find('pencil-point-on-hyperbola');
 replace(barrel,new THREE.CylinderGeometry(pencilRadius,pencilRadius,.54,32));barrel.position.z=.215;
 replace(cone,new THREE.CylinderGeometry(.018,pencilRadius,.07,32));cone.rotation.x=-Math.PI/2;cone.position.z=-.09;point.position.z=-.145;find('white-thread-bight-around-pencil').visible=false;
 b.pencilBarrel=barrel;b.pencilPoint=point;
 for(const cord of[b.focusCord,b.ruleCord]){cord.geometry.dispose();cord.geometry=new THREE.CylinderGeometry(cordRadius,cordRadius,1,16);}
 const wrap=new THREE.Mesh(wrapGeometry(),b.focusCord.material);wrap.userData.role='continuous-finite-cord-wrapped-around-pencil';root.add(wrap);b.pencilWrap=wrap;
 Object.assign(root.userData,{hideGround:true,cameraFov:8,cameraDirection:new THREE.Vector3(0,0,1),minimumDisplayCycleSeconds:8,cameraFitBounds:new THREE.Box3(new THREE.Vector3(-2.8,-3.35,-.28),new THREE.Vector3(2.8,2.3,.80)),reconstructionNote:'The exact hyperbola follows an ideal point-string construction. The displayed finite cord is illustrative: its prescribed winding requires changing length, so it is not an inextensible string.'});
 root.userData.sampledMotionBounds={min:root.userData.cameraFitBounds.min.toArray(),max:root.userData.cameraFitBounds.max.toArray()};
 // Pass 57: both branches are traced on a plain drawing board whose top face
 // is the drawing plane (the traced lines' undersides, the pencil point). The
 // two focus pins stand with their collars in bores through it.
 root.updateMatrixWorld(true);
 const foci=[b.upperFocusPin,b.lowerFocusPin].map(pin=>pin.collar.getWorldPosition(new THREE.Vector3()));
 // Pass 62: Brown draws the branches straight on his page, so the board's
 // face is given the page's tone under the default light (tone-mapped it
 // shaded as a grey backdrop filling the plate). It is still the solid board
 // holding the pins and traced lines, receiving the rule's shadow, and its
 // edges and back show in rotated views.
 b.drawingBoard=addDrawingBoard(root,{min:[-2.62,-2.62],max:[2.62,2.62],top:-.17,holes:foci.map(f=>[f.x,f.y,.1705]),holeDepth:.075,color:BOARD_PAGE_TINT});
 b.drawingBoard.material.toneMapped=false;
 root.traverse(o=>{for(const m of(Array.isArray(o.material)?o.material:[o.material]))if(m)m.fog=false;});
 const update=state=>{
  const p=hyperbolaCordPath(state);b.focusCord.userData.setEndpoints(p.start,p.entry);b.ruleCord.userData.setEndpoints(p.exit,p.end);
  const a=wrap.geometry.attributes.position,n=wrap.geometry.attributes.normal;
  for(let i=0;i<=64;i++){const f=i/64,theta=p.angle+p.sweep*f,radial=new THREE.Vector3(Math.cos(theta),Math.sin(theta),0),tangent=new THREE.Vector3(-p.radius*Math.sin(theta)*p.sweep,p.radius*Math.cos(theta)*p.sweep,p.z2-p.z1).normalize(),binormal=new THREE.Vector3().crossVectors(tangent,radial),center=new THREE.Vector3(state.pencilPoint.x+p.radius*Math.cos(theta),state.pencilPoint.y+p.radius*Math.sin(theta),p.z1+(p.z2-p.z1)*f);for(let j=0;j<=8;j++){const normal=radial.clone().multiplyScalar(Math.cos(turn*j/8)).addScaledVector(binormal,Math.sin(turn*j/8)),point=center.clone().addScaledVector(normal,cordRadius),index=i*9+j;a.setXYZ(index,...point.toArray());n.setXYZ(index,...normal.toArray());}}
  a.needsUpdate=true;n.needsUpdate=true;wrap.geometry.computeBoundingBox();wrap.geometry.computeBoundingSphere();
  root.userData.finiteCord={...p,cordRadius,pencilRadius,idealLength:root.userData.geometry.threadLength,lengthResidual:p.visibleLength-root.userData.geometry.threadLength};
 };
 let min=Infinity,max=-Infinity;for(let i=0;i<=2048;i++){const p=hyperbolaCordPath(root.userData.stateAtTime(root.userData.geometry.cycleDuration*i/2048)),residual=p.visibleLength-root.userData.geometry.threadLength;min=Math.min(min,residual);max=Math.max(max,residual);}
 root.userData.finiteCordLengthRange={minimumResidual:min,maximumResidual:max,maximumVariation:max-min,idealLength:root.userData.geometry.threadLength,relativeVariation:(max-min)/root.userData.geometry.threadLength,inextensible:false,trajectoryUsesIdealPointString:true,winding:'prescribed-clockwise'};
 return update;
}

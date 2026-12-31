import * as THREE from 'three';
import paths from './baked/star-tappet-paths.js';
import {plate,poly,circle,ring,add,sub,rotate,polygonClipping as clip} from './finite-plate-geometry.js';
import { tangentArcs, tangentProfile } from './tangent-profile.js';
function sample(values,q){const x=q*(values.length-1),i=Math.min(values.length-2,Math.floor(x)),f=x-i;return{angle:values[i]*(1-f)+values[i+1]*f,derivative:(Math.abs(f)<1e-7&&i>0?(values[i+1]-values[i-1])/2:values[i+1]-values[i])*(values.length-1)};}
export function starTappetState(s,g,profileClearanceAt){
  if(s.stage==='arm-rising-clear-after-index')s.stage='handoff-dwell-after-index';
  if(s.stage==='arm-returning-clear-to-next-tooth')s.stage='holding-dwell-before-return';
  const tappet=sample(paths.tappet,s.cyclePhase),holding=sample(paths.holding,s.cyclePhase);
  s.tappetDelta=tappet.angle;s.tappetDeltaSpeed=tappet.derivative/4;
  s.tappetAngle=s.carrierAngle+g.tappetRestRelativeAngle+tappet.angle;
  s.tappetAngularSpeed=s.carrierAngularSpeed+s.tappetDeltaSpeed;
  s.tappetNoseCenter=s.tappetHinge.clone().add(new THREE.Vector2(Math.cos(s.tappetAngle),Math.sin(s.tappetAngle)).multiplyScalar(g.tappetLength));
  const contact=profileClearanceAt(s.tappetNoseCenter,g.tappetNoseRadius-.0005,s.wheelAngle);
  s.tappetClearance=contact.clearance;
  s.returnContact=s.driveContact?null:{...contact,engaged:contact.clearance<.008};
  s.holdingClickAngle=g.holdingClickRestAngle+holding.angle;s.holdingClickDelta=holding.angle;
  s.holdingClickAngularSpeed=holding.derivative/4;s.holdingClickDeflected=Math.abs(holding.angle)>1e-8;
  const center=g.holdingClickPivot.clone().add(new THREE.Vector2(Math.cos(s.holdingClickAngle),Math.sin(s.holdingClickAngle)).multiplyScalar(g.holdingClickLength));
  const hold=profileClearanceAt(center,g.holdingClickRadius-.0005,s.wheelAngle);
  s.holdingClickState={...hold,clickDelta:holding.angle,deflected:s.holdingClickDeflected,engaged:hold.clearance<.001};
  s.holdingClickEngaged=s.holdingClickState.engaged;
  s.holdingTorque=s.holdingClickEngaged?-hold.profilePoint.x*hold.normal.y+hold.profilePoint.y*hold.normal.x:null;
  s.ratchetLockedAgainstReverse=s.wheelDwelling&&s.holdingClickEngaged;
  s.prescribedReturnAndDrop=true;return s;
}
// Brown's holding click is one smooth crescent: from its pivot eye above the
// star it sweeps round outside the points on a single circular arc and ends
// in a rounded nose seated in the root of a space, against the next point's
// almost radial face. Set out at rest in the star's frame (wheel angle 0);
// returned in the click's frame (pivot at the origin, nose centre on +x).
// Brown's click is a broad crescent: it swells from the nose into a large
// round eye concentric with the pivot, pierced by the pin hole.
export const CLICK_BAND_HALF_WIDTH=.1,CLICK_BAND_CLEARANCE=.05,CLICK_EYE_RADIUS=.22,CLICK_EYE_HALF_WIDTH=.17,CLICK_HOOK_TURN=0;
const clickHalfWidth=(f,rc)=>CLICK_EYE_HALF_WIDTH+(rc-CLICK_EYE_HALF_WIDTH)*f**1.3;
export function holdingClickOutline(g){
  const P=[g.holdingClickPivot.x,g.holdingClickPivot.y],a0=g.holdingClickRestAngle,Lc=g.holdingClickLength,rc=g.holdingClickRadius-.0005,w=CLICK_BAND_HALF_WIDTH;
  const C=[P[0]+Lc*Math.cos(a0),P[1]+Lc*Math.sin(a0)];
  // The arc's apex stands just outside the tip circle midway round.
  let aP=Math.atan2(P[1],P[0]),aC=Math.atan2(C[1],C[0]);while(aC<aP)aC+=2*Math.PI;
  const aM=(aP+aC)/2,Rm=g.ratchetOuterRadius+CLICK_BAND_CLEARANCE+clickHalfWidth(.5,rc),M=[Rm*Math.cos(aM),Rm*Math.sin(aM)];
  // Circle through P, M and C.
  const d=2*(P[0]*(M[1]-C[1])+M[0]*(C[1]-P[1])+C[0]*(P[1]-M[1])),s2=q=>q[0]*q[0]+q[1]*q[1];
  const Q=[(s2(P)*(M[1]-C[1])+s2(M)*(C[1]-P[1])+s2(C)*(P[1]-M[1]))/d,(s2(P)*(C[0]-M[0])+s2(M)*(P[0]-C[0])+s2(C)*(M[0]-P[0]))/d];
  const R=Math.hypot(P[0]-Q[0],P[1]-Q[1]);
  let tP=Math.atan2(P[1]-Q[1],P[0]-Q[0]),tM=Math.atan2(M[1]-Q[1],M[0]-Q[0]),tC=Math.atan2(C[1]-Q[1],C[0]-Q[0]);
  // Go from P to C through M.
  const ccw=(x,y)=>{let v=y-x;while(v<0)v+=2*Math.PI;return v;};
  const sweep=ccw(tP,tM)<ccw(tP,tC)?ccw(tP,tC):-ccw(tC,tP);
  const n=72,local=[];
  for(let i=0;i<=n;i++){const f=i/n,t=tP+sweep*f,p=[Q[0]+R*Math.cos(t),Q[1]+R*Math.sin(t)];
   const half=clickHalfWidth(f,rc);local.push([rotate(sub(p,P),-a0),half]);}
  const upper=[],lower=[];
  local.forEach(([p,r],i)=>{const q=local[Math.min(local.length-1,i+1)][0],o=local[Math.max(0,i-1)][0],dd=sub(q,o),l=Math.hypot(...dd),nx=-dd[1]/l,ny=dd[0]/l;upper.push([p[0]+nx*r,p[1]+ny*r]);lower.push([p[0]-nx*r,p[1]-ny*r]);});
  const [tip]=local.at(-1),dt=sub(tip,local.at(-2)[0]),ta=Math.atan2(dt[1],dt[0]),nose=[];
  for(let i=1;i<24;i++){const t=ta+Math.PI/2-Math.PI*i/24;nose.push(add(tip,[rc*Math.cos(t),rc*Math.sin(t)]));}
  const ringPoints=[...upper,...nose,...lower.reverse()];
  return clip.union(poly(ringPoints),poly(circle([0,0],CLICK_EYE_RADIUS,64)));
}
// Measured in the carrier frame at rest, from the hinge, +x towards the
// star and +y down the page. Preserve the solved contact circles at the
// nose and the spring. All intervening edges are arcs and common tangents.
function steppedTappet(g) {
  const angle = g.tappetRestRelativeAngle;
  const nose = rotate([g.tappetLength, 0], angle);
  const lobe = g.tappetTailLobe;
  const crown = [1.035, -0.235, 0.04];
  const notch = [1.35, -0.135, -0.052];
  const belly = [1.045, -0.56, 0.827];
  const working = [crown, notch, [...nose, g.tappetNoseRadius - 0.0005], belly];

  // The broad end stands proud of the thin tail. Its rounded shoulder
  // turns away from the oblique end of the red arm on the return stroke.
  const local = p => rotate(p, -angle);
  const arcs = tangentArcs([...working, [0.737, 0.012, 0.255], [0.587, -0.17, 0.105]], 144);
  const shoulder = arcs.slice(4).flat().map(local);
  const blade = arcs.slice(0, 4).flat().map(local);
  const back = tangentArcs([...working, [0.14, 0.48, -0.213],
    [...rotate(lobe.center, angle), lobe.radius], [-0.066, -0.03, 0.245]], 144)
    .slice(4).flat().map(local);
  const head = [...blade, ...shoulder];
  const tail = [...back, ...shoulder.slice().reverse()];
  const bore = circle([0, 0], 0.12, 96).reverse();

  // One closed solid. Triangulate both sides of the step separately and
  // share the shoulder edge, leaving no buried walls between the layers.
  const low = -0.49, step = -0.31, high = 0.09;
  const vertices = [];
  function face(contour, hole, z, front) {
    const vectors = ring => ring.map(p => new THREE.Vector2(...p));
    const points = [...contour, ...hole];
    const faces = THREE.ShapeUtils.triangulateShape(vectors(contour), hole.length ? [vectors(hole)] : []);
    for (const triangle of faces) {
      for (const index of front ? triangle : triangle.reverse()) vertices.push(...points[index], z);
    }
  }
  function walls(points, from, to) {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      vertices.push(...a, from, ...b, from, ...b, to, ...a, from, ...b, to, ...a, to);
    }
  }
  face(head, [], low, false);
  face(tail, bore, low, false);
  face(head, [], high, true);
  face(tail, bore, step, true);
  walls([shoulder.at(-1), ...blade, shoulder[0]], low, step);
  walls([shoulder[0], ...back, shoulder.at(-1)], low, step);
  walls([...bore, bore[0]], low, step);
  walls([...head, head[0]], step, high);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  // The return-path generator checks the section in the star's plane.
  geometry.userData.plate = {low: step, high, polygons: poly(head)};
  geometry.userData.tappet = {head, tail, bore, low, step, high};
  return geometry;
}

// The left end of the arm is a scarf beside the moving shoulder. The
// nearly horizontal edges taper to the rounded seat at the far pivot.
function carrierProfile(length) {
  return poly(tangentProfile([
    [-0.12, 0, 0.221], [length + 0.053, -0.215, 0.055],
    [length + 0.432, 0.196, 0.067],
  ]));
}

export function finishStarTappet(root){
  const d=root.userData,b=d.blocks,g=d.geometry;
  const replace=(mesh,geometry,reset=false)=>{mesh.geometry.dispose();mesh.geometry=geometry;if(reset)mesh.rotation.set(0,0,0);};
  const carrierOutline = carrierProfile(g.carrierLength);
  replace(b.carrierBody, plate(clip.difference(carrierOutline,
    poly(circle([0, 0], 0.089, 128)), poly(circle([g.carrierLength, 0], 0.074, 128))), -0.085, 0.085));
  g.tappetTailLobe = {center: [-0.5, 0.28], radius: 0.2};
  replace(b.tappetBody, steppedTappet(g));
  replace(b.ratchet.userData.indicator,new THREE.BoxGeometry(.04,.16,.008));
  b.ratchet.userData.indicator.position.set(0,.21,g.ratchetDepth/2+.004);
  // The pin crosses the arm and the thin rear eye only. No boss floats
  // on the viewer's side of the arm.
  b.tappetHingeIndex.position.z = -0.10;
  replace(b.tappetHingeHub, ring(0.074, 0.119, -0.499, -0.30, 96), true);
  replace(b.carrierBearing,ring(.089,.15,-.03,.03,128),true);
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.43, 64), b.carrierBearing.material);
  pin.rotation.x = Math.PI / 2;
  pin.position.z = -0.295;
  pin.userData.role = 'finite-independent-tappet-hinge-pin';
  b.tappet.add(pin);
  replace(b.holdingClickBody,plate(clip.difference(holdingClickOutline(g),poly(circle([0,0],.074,128))),-.06,.06));
  replace(b.holdingClickBearing,ring(.074,.12,-.035,.035,128),true);
  const shaft=b.holdingClickShaft.userData.rotor.children.find(o=>o.isMesh);replace(shaft,new THREE.CylinderGeometry(.07,.07,.34,64));
  // p101: Brown draws a plain round hole: the hub stands inside the star's
  // own faces (0.22 deep) instead of 0.1 proud, where it read only as a
  // crescent shadow. The arbor and the arm's pivot pin end just past their
  // parts instead of running out as long black spikes.
  replace(b.ratchet.userData.hub,ring(.104,.31,-.105,.105,128));
  {const arbor=b.ratchetShaft.userData.rotor.children.find(o=>o.isMesh);arbor.geometry.scale(1,.48/.94,1);b.ratchetShaft.position.z=.5;b.ratchetShaft.userData.length=.48;
   const armPin=b.carrierShaft.userData.rotor.children.find(o=>o.isMesh);armPin.geometry.scale(1,.28/.72,1);b.carrierShaft.position.z=.33;b.carrierShaft.userData.length=.28;}
  // The old spring lived half a unit in front of its clamp/arm. Keep the
  // same bending curve but move it into the arm/tappet layers and join it.
  // Spring and clamp sit behind the arm, in the tail lobe's plane (world 0.1).
  b.tappetSpring.position.z=-.7;b.springClamp.position.z=-.2;
  const clampBridge=new THREE.Mesh(new THREE.BoxGeometry(.28,.16,.1),b.springClamp.material);clampBridge.position.set(.39,.16,-.1);b.carrierGroup.add(clampBridge);
  // Brown draws plain pivot holes and a spring riveted to the arm: the star's
  // hub, the tappet's hinge boss and the spring clamp take their parts' colours
  // and the fixed bearing washers are only a rim round their pins.
  b.ratchet.userData.hub.material=b.ratchet.userData.body.material;b.tappetHingeHub.material=b.tappetBody.material;
  b.springClamp.material=b.carrierBody.material;clampBridge.material=b.carrierBody.material;
  d.workingParts={pin,clampBridge,paths};d.minimumDisplayCycleSeconds=6;d.hideGround=true;
  d.sourceAnimation.reason='Animation unavailable: fetched source has no inline add_model registration or mm_present program.';
  d.reconstructionNote='The spring-held tappet drives the rising face of the six-point star; finite noses reach the wheel. The return and holding-click drop follow continuous prescribed clearance paths, with inferred spring bias and a dwell for transfer. Spring forces, impact, friction and loaded transfer are not dynamically validated.';
  d.dynamics={forceValidated:false,prescribedReturnAndHolding:true,velocityContinuous:false};
  root.traverse(o=>{if(o.isMesh)for(const material of[].concat(o.material))material.fog=false;});
}

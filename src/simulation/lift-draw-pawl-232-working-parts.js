import {finishRockingPawl232} from './lift-draw-pawl-232-branch.js';
import * as T from 'three';
import {poly,circle,plate,polygonClipping as clip} from './finite-plate-geometry.js';
import {makeBoredPlanarLink} from './bored-planar-link.js';

function unexpanded(mesh,extra=[]){
 const {shapes,options}=mesh.geometry.parameters;
 const region=clip.difference(poly(shapes.getPoints(48).map(p=>p.toArray())),...shapes.holes.map(h=>poly(h.getPoints(48).map(p=>p.toArray()))),...extra.map(([x,y,r])=>poly(circle([x,y],r,96))));
 const old=mesh.geometry;mesh.geometry=plate(region,-options.depth/2,options.depth/2);old.dispose();
}

export function finishLiftDrawPawl232(model){
 const d=model.root.userData,b=d.blocks,g=d.geometry;
 // Bevels must not close bores or enlarge the square tooth working section.
 unexpanded(b.wheel.userData.body);unexpanded(b.pawlBody,[[g.shortLinkLength,0,.076]]);
 // Handle B's rounded end runs on the wheel shaft (r .105) with a .0005
 // running fit; the end is rounded out to r .16 to leave a wall round the bore.
 {const lever=b.inputLeverBody,{shapes,options}=lever.geometry.parameters;
  const region=clip.difference(clip.union(poly(shapes.getPoints(48).map(p=>p.toArray())),poly(circle([0,0],.16,96))),
   poly(circle([0,0],.1055,96)),poly(circle([g.shortLinkLength,0],.076,96)));
  lever.geometry.dispose();lever.geometry=plate(region,-options.depth/2,options.depth/2);}
 const frameShape=b.framePlate.geometry.parameters.shapes,frameRegion=clip.difference(clip.union(poly(frameShape.getPoints(48).map(p=>p.toArray())),poly(circle(g.retainingPivot.toArray(),.14,96))),...frameShape.holes.filter(h=>h.getPoints(8)[0].length()>.3).map(h=>poly(h.getPoints(48).map(p=>p.toArray()))),poly(circle(g.retainingPivot.toArray(),.070,96)),poly(circle([0,0],.1055,96)));b.framePlate.geometry.dispose();b.framePlate.geometry=plate(frameRegion,-.07,.07);
 // Carrier A journals on the wheel shaft (r .105) with a .0005 running fit.
 // C and the square teeth share one band. A and B cross each other,
 // and the vertical link passes both, so keep a running gap at each face.
 const layers=g.axialLayers;
 const wheelFront=layers.wheel.depth/2;
 layers.frameA={center:wheelFront+.015+.07,depth:.14};
 layers.inputB={center:layers.frameA.center+.07+.015+.07,depth:.14};
 layers.coupler={center:layers.inputB.center+.07+.015+.06,depth:.12};
 delete layers.retainingClick;
 b.framePlate.position.z=layers.frameA.center;
 b.inputLever.position.z=layers.inputB.center;
 const wheelIndex=b.wheel.userData.index;wheelIndex.geometry.dispose();wheelIndex.geometry=new T.BoxGeometry(.045,.8,.012);wheelIndex.position.set(0,-1.15,wheelFront+.006);
 const oldCoupler=b.coupler;oldCoupler.visible=false;
 const coupler=makeBoredPlanarLink({length:g.groundLength,width:.13,eyeRadius:.115,boreRadius:.076,depth:.12},b.inputLeverBody.material);coupler.userData.role='232-through-bored-parallelogram-coupler';model.root.add(coupler);b.coupler=coupler;
 // Brown draws no retaining click: A's two holes are its fixing bolts and the
 // caption names only B, C and the wheel. The reconstructed face-mounted click
 // (a roller reaching back to the teeth from in front) is not built; the wheel
 // dwells between draws by prescribed friction. The upper fixed pin stays as
 // the guide pin running in A's curved slot.
 {const click=b.retainingClick;click.removeFromParent();click.traverse(o=>o.geometry?.dispose());
  for(const key of ['retainingClick','retainingBody','retainingNose'])delete b[key];}
 d.sourceAnimation={...d.sourceAnimation,available:false,reason:'The fetched official page has no canvas, inline animation program or ae.add_model registration (checked 2026-09-16).'};
 d.hideGround=true;d.minimumDisplayCycleSeconds=6;
 model.root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}for(const mat of(Array.isArray(o.material)?o.material:[o.material]))if(mat)mat.fog=false;});
 model.cameraDirection=new T.Vector3(.6,.45,12);
 return finishRockingPawl232(model);
}

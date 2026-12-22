import * as THREE from 'three';
import clip from 'polygon-clipping';
import {matte,PALETTE,markShadows} from '../primitives.js';

import {smoothExtrudeGeometry} from '../smooth-extrusion.js';

// Brown's straight rails blend into broad bowed ends. Solve the two circle
// centres from their internal tangency, then mirror a quadrant. The short
// broken-off stems at each side have an external tangent root fillet.
function frameOutline(halfWidth, halfHeight, flat, corner, stems) {
  const sag = halfWidth - flat, rise = halfHeight - corner;
  const radius = (sag ** 2 - corner ** 2 + rise ** 2) / (2 * (sag - corner));
  const center = halfWidth - radius;
  const join = Math.atan2(rise, flat - center);
  const shoulder = stems ? Math.asin((stems.halfWidth + stems.fillet) / (radius + stems.fillet)) : 0;
  const quadrant = [];
  function arc(x, y, r, start, end) {
    const n = Math.ceil(Math.abs(end - start) * 90 / Math.PI);
    for (let i = quadrant.length ? 1 : 0; i <= n; i++) {
      const a = start + (end - start) * i / n;
      quadrant.push([x + r * Math.cos(a), y + r * Math.sin(a)]);
    }
  }
  arc(flat, rise, corner, Math.PI / 2, join);
  arc(center, 0, radius, join, shoulder);
  if (stems) {
    const {fillet, halfWidth} = stems;
    arc(center + (radius + fillet) * Math.cos(shoulder), halfWidth + fillet,
      fillet, Math.PI + shoulder, 1.5 * Math.PI);
  } else quadrant.at(-1)[1] = 0;
  const points = [];
  for (const sign of [1, -1]) {
    const side = quadrant.slice();
    if (stems) side.push([sign > 0 ? stems.right : stems.left, stems.halfWidth]);
    const lower = side.slice(0, stems ? side.length : -1).reverse().map(([x,y]) => [x,-y]);
    for (const [x, y] of side.concat(lower)) points.push([267 + sign * x, 264 - sign * y]);
  }
  return points;
}

export function makeThreeWiperGeometry(){
 const root=new THREE.Group(),frame=new THREE.Group(),rotor=new THREE.Group();root.add(frame,rotor);
 const world=([x,y])=>[(x-257)/100,(264-y)/100];
 const path=(commands)=>{const s=new THREE.Shape();for(const [op,...coords] of commands){const p=[];for(let i=0;i<coords.length;i+=2)p.push(...world(coords.slice(i,i+2)));s[op](...p);}s.closePath();return s.getPoints(12).map(p=>[p.x,p.y]);};
 const outer = frameOutline(230, 176, 161, 34, {halfWidth:21, fillet:19, left:261, right:252}).map(world);
 const inner = frameOutline(195, 142, 141, 25).map(world);
 // Keep the asymmetric working faces. The outer ink measurements are
 // independent of the two wiper contacts.
 const upper=path([['moveTo',334,121],['bezierCurveTo',363,133,365,150,365,174],['lineTo',365,202],['bezierCurveTo',365,218,374,227,394,230],['lineTo',394,158],['bezierCurveTo',394,137,402,126,413,121]]);
 const lower=path([['moveTo',160,305],['bezierCurveTo',180,306,190,317,190,340],['lineTo',190,373],['bezierCurveTo',190,393,201,404,217,408],['lineTo',134,408],['bezierCurveTo',153,395,159,380,160,355]]);
 const polygon=clip.union([outer,inner],[upper],[lower]);
 const parts=[],cells=[];
 for(const rings of polygon){
  const s=new THREE.Shape(rings[0].map(p=>new THREE.Vector2(...p)));s.holes=rings.slice(1).map(r=>new THREE.Path(r.map(p=>new THREE.Vector2(...p))));
  const geometry=smoothExtrudeGeometry(s,.18,{low:-.09,curveSegments:1});
  const mesh=new THREE.Mesh(geometry,matte(PALETTE.driven));frame.add(mesh);parts.push(mesh);
  const contour=rings[0].slice(0,-1).map(p=>new THREE.Vector2(...p)),holes=rings.slice(1).map(r=>r.slice(0,-1).map(p=>new THREE.Vector2(...p)));
  const vertices=[...contour,...holes.flat()];
  for(const face of THREE.ShapeUtils.triangulateShape(contour,holes)){
   const [a,b,c]=face.map(i=>vertices[i]);
   // Boolean unions can leave collinear cap slivers. They have no meaningful
   // volume and cannot define a stable three-dimensional convex collision cell.
   if(Math.abs((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x))<1e-12)continue;
   cells.push([-.09,.09].flatMap(z=>face.map(i=>[vertices[i].x,vertices[i].y,z])));
  }
 }
 const disk=(radius,depth)=>{const g=new THREE.CylinderGeometry(radius,radius,depth,64);g.rotateX(Math.PI/2);return g;};
 const radius=1.075,headRadius=.185;
 const hub=new THREE.Mesh(disk(.41,.24),matte(PALETTE.driver));rotor.add(hub);
 const shaft=new THREE.Mesh(disk(.20,.32),matte(PALETTE.ink));rotor.add(shaft);
 for(let i=0;i<3;i++){
  const a=i*2*Math.PI/3,arm=new THREE.Mesh(new THREE.BoxGeometry(radius-.25,.12,.14),matte(PALETTE.driver));
  arm.position.set((radius+.25)/2*Math.cos(a),(radius+.25)/2*Math.sin(a),0);arm.rotation.z=a;rotor.add(arm);
  const head=new THREE.Mesh(disk(headRadius,.20),matte(PALETTE.driver));head.position.set(radius*Math.cos(a),radius*Math.sin(a),0);rotor.add(head);
 }
 rotor.rotation.z=Math.PI/6;markShadows(root);root.traverse(o=>{if(o.material)o.material.fog=false;});
 root.userData={blocks:{frame,rotor},cells,polygon,gates:[upper,lower],profile:{radius,headRadius,sourceAngle:Math.PI/6},parts};
 return {root,focus:new THREE.Vector3(),cameraDirection:new THREE.Vector3(.2,.15,10)};
}

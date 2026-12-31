import * as THREE from 'three';
import {pumpCatchRope} from './pump-catch-rope.js';
import pumpMotion from './mujoco-open-rope/pump.js';
import {hangingSpan, ropeTrack} from './mujoco-open-rope/playback.js';

const fallingSpan = ropeTrack(pumpMotion);
const integral=(f,n=256)=>{
  let sum=f(0)+f(1);
  for(let i=1;i<n;i++)sum+=(i%2?4:2)*f(i/n);
  return sum/(3*n);
};
export function pumpCatchRopeCenterline(q,{radius,ropeLength=4.75,z=-.49,arcStep=.003,time}={}){
  const rope=pumpCatchRope(q,{radius,ropeLength}),p=rope.path;
  if(rope.gap < -1e-7)throw Error('Cannot draw an overstretched pump rope');
  if(p.winding<0||q[0]<-Math.PI)throw Error('Rope mesh requires the qualified left-wrap motion range');
  const wrapped=p.arcAngle>1e-7,A=wrapped?p.tangent:p.anchor,
    tangent=wrapped?[0,-1]:[Math.sin(q[0]),-Math.cos(q[0])],B=[-radius,A[1]-.25],
    C=[A[0]+tangent[0]/12,A[1]+tangent[1]/12],D=[B[0],B[1]+1/12],
    lead=t=>{const s=1-t;return [0,1].map(k=>s*s*s*A[k]+3*s*s*t*C[k]+3*s*t*t*D[k]+t*t*t*B[k]);},
    leadDerivative=t=>{const s=1-t;return [0,1].map(k=>3*s*s*(C[k]-A[k])+6*s*t*(D[k]-C[k])+3*t*t*(B[k]-D[k]));},
    leadLength=integral(t=>Math.hypot(...leadDerivative(t))),
    verticalLength=B[1]-p.pump[1],arcLength=wrapped?radius*p.arcAngle:0,
    target=ropeLength-arcLength-leadLength;
  if(target<verticalLength-1e-7)throw Error('The rope clamp lead-in exceeds the available length');
  const slack=Math.max(0,target-verticalLength);
  // Material leaves the wheel along its tangent. During overrun the
  // supported lead descends with the clamp, feeding the free span.
  const cut=-.85-slack,endCut=p.pump[1]+.20,bowSpan=cut-endCut;
  if(bowSpan<=0||B[1]<cut||verticalLength<=0)throw Error('Pump rope is outside the reconstructed guide range');
  const points=[],tangents=[],append=(point,t)=>{points.push(point);tangents.push(new THREE.Vector3(...t).normalize().toArray());};
  if(wrapped){
    const count=Math.ceil(p.arcAngle/arcStep);
    for(let i=0;i<count;i++){const a=p.alpha+p.arcAngle*i/count;append([radius*Math.cos(a),radius*Math.sin(a),z],[-Math.sin(a),Math.cos(a),0]);}
  }
  for(let i=0;i<64;i++){const t=i/64;append([...lead(t),z],[...leadDerivative(t),0]);}
  // Include support boundaries exactly. The final 0.2 units stay vertical
  // through the hollow ferrule on the crosshead.
  append([B[0],B[1],z],[0,-1,0]);
  append([-radius,cut,z],[0,-1,0]);
  let amplitude=0;
  if(slack>1e-10){
    // A position-only geometry query lacks motion history. Use the shape
    // near maximum overrun in that case. Playback always supplies time.
    const {along,across}=hangingSpan(fallingSpan,time??6.97,bowSpan,bowSpan+slack,512);
    for(let i=1;i<=512;i++){
      const tangent=i===512?[0,-1,0]:[across[i+1]-across[i-1],along[i-1]-along[i+1],0];
      append([-radius+across[i],cut-along[i],z],tangent);
      amplitude=Math.max(amplitude,Math.abs(across[i]));
    }
  }else{
    for(let i=1;i<=512;i++)append([-radius,cut-bowSpan*(i/512),z],[0,-bowSpan,0]);
  }
  append([...p.pump,z],[0,-1,0]);
  return {points,tangents,amplitude,arcLength,leadLength,verticalLength,
    length:arcLength+leadLength+verticalLength+slack,ideal:rope,
    qualification:'Fixed-length winding and clamp lead with a baked planar MuJoCo free span during overrun. Rope inertia does not feed back into the catch solve.'};
}

// Closed swept circular section. Shared side rings and separate flat caps
// retain exactly matching boundary coordinates for independent solid audits.
export function pumpCatchRopeMesh(centerline,{radius=.0625,sides=24}={}){
  const {points,tangents}=centerline,position=[],normal=[],uv=[],index=[],distances=[0],stride=sides+1;
  for(let i=1;i<points.length;i++)distances.push(distances[i-1]+Math.hypot(...points[i].map((v,k)=>v-points[i-1][k])));
  for(let i=0;i<points.length;i++){
    const T=new THREE.Vector3(...tangents[i]),U=new THREE.Vector3(T.y,-T.x,0).normalize(),V=new THREE.Vector3().crossVectors(T,U),P=new THREE.Vector3(...points[i]);
    for(let j=0;j<=sides;j++){const a=(j%sides)*2*Math.PI/sides,N=U.clone().multiplyScalar(Math.cos(a)).addScaledVector(V,Math.sin(a));
      position.push(...P.clone().addScaledVector(N,radius).toArray());normal.push(...N.toArray());uv.push(distances[i]/centerline.length,j/sides);
      if(i<points.length-1&&j<sides){const x=i*stride+j,y=x+1;index.push(x,y,x+stride,y,y+stride,x+stride);}}
  }
  for(const i of [0,points.length-1]){
    const start=position.length/3,sign=i===0?-1:1,N=tangents[i].map(v=>sign*v);
    for(let j=0;j<sides;j++){position.push(...position.slice(3*(i*stride+j),3*(i*stride+j+1)));normal.push(...N);uv.push(0,0);}
    const center=position.length/3;position.push(...points[i]);normal.push(...N);uv.push(0,0);
    for(let j=0;j<sides;j++){const a=start+j,b=start+(j+1)%sides;index.push(...(sign<0?[center,b,a]:[center,a,b]));}
  }
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
  geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setIndex(index);
  return geometry;
}

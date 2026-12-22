import * as THREE from 'three';
import source from './source.js';
import {triangularEccentricProfile} from '../triangular-eccentric-profile.js';
import {triangularEccentricEnvelope} from './envelope.js';
import {cubicPolyline} from '../cubic-polyline.js';
import {plate,poly,circle,disk,ring,polygonClipping as clip} from '../finite-plate-geometry.js';
import {PALETTE,matte,markShadows} from '../primitives.js';
import {addYokeStems} from '../eccentric-yoke-outline.js';
import {smoothShadeExtrusion} from '../smooth-extrusion.js';

export {THREE};

function side(points) {
  const result=[];
  for(let i=0;i<points.length-1;i++) {
    const b=points[i],c=points[i+1],a=points[i-1]??b,d=points[i+2]??c;
    result.push(...cubicPolyline([b,b.map((x,k)=>x+(c[k]-a[k])/6),c.map((x,k)=>x-(d[k]-b[k])/6),c],.001).points.slice(0,-1));
  }
  return [...result,points.at(-1)];
}

export function makeTriangularEccentricGeometry({chordTolerance=.00001}={}) {
  const root=new THREE.Group(),parts={},families={},blocks={};
  const attach=(name,geometry,family,color,position=[0,0,0])=>{
    if(!blocks[family]){blocks[family]=new THREE.Group();root.add(blocks[family]);}
    const mesh=new THREE.Mesh(geometry,matte(color,{metalness:.14,roughness:.6}));
    mesh.name=name;mesh.position.fromArray(position);blocks[family].add(mesh);parts[name]=mesh;families[name]=family;return mesh;
  };
  const profile=triangularEccentricProfile({width:source.width/100,smallRadius:source.smallRadius/100});
  const outline=profile.outline(chordTolerance),originY=source.axis[1]-profile.amplitude*100;
  const point=([x,y])=>[(x-source.axis[0])/100,(originY-y)/100];
  const radius=source.shaftRadius/100,rodRadius=source.rodRadius/100,clearance=.001;
  const depth=.22,bodyDepth=.28;
  const tracedOuter=poly([...side(source.outerLeft.map(point)),...side(source.outerRight.map(point)).reverse()]);
  // Average opposite dimensions to remove the tilt of the drawn rails.
  // Each cheek is a circular segment through its ends and widest point.
  const {outerLeft:left,outerRight:right} = source;
  const halfHeight = (left.at(-1)[1] + right.at(-1)[1] - left[0][1] - right[0][1]) / 400;
  const endX = (right[0][0] + right.at(-1)[0] - left[0][0] - left.at(-1)[0]) / 400;
  const waist = (Math.max(...right.map(p=>p[0])) - Math.min(...left.map(p=>p[0]))) / 200;
  const sag = waist - endX, sideRadius = (halfHeight ** 2 + sag ** 2) / (2 * sag);
  const span = Math.asin(halfHeight / sideRadius);
  const cheek = Array.from({length:97}, (_,i) => {
    const angle = span * (1 - i / 48);
    return [waist + sideRadius * (Math.cos(angle) - 1), sideRadius * Math.sin(angle)];
  });
  const rodRoots = [halfHeight, -halfHeight];
  const end = (source.rodTips[1] - source.rodTips[0]) / 200 + .04;
  const rodTips = [end, -end];
  const outer = addYokeStems(poly([...cheek,...cheek.map(([x,y])=>[-x,-y])]), {
    axis: 'y', roots: rodRoots, tips: rodTips, halfWidth: rodRadius, fillet: .15,
  });
  const tracedHole=poly([...side(source.innerLeft.map(point)),...side(source.innerRight.map(point)).reverse()]);
  // The opening keeps Brown's straight rail edges but its sides must clear
  // the cam corners' horizontal sweep (the envelope reaches the largest
  // radius at mid-height), so each side is one gentle bow outside the
  // envelope, turned into the rail edges by small round corners.
  const envelope=triangularEccentricEnvelope(profile);
  const insideHeight = (source.lowerHoleY-source.upperHoleY)/200;
  const holeY = [insideHeight, -insideHeight];
  const idealHole=(()=>{
    const [top,bottom]=holeY,mid=0;
    const reach=Math.max(...envelope.boundary.map(p=>Math.abs(p[0]))),bulge=reach+.05,corner=.12;
    const sideX=y=>bulge-.07*(y-mid)**2,points=[],steps=48;
    const yHigh=top-corner,yLow=bottom+corner;
    // Round corner between side point (x0, y0) and the rail edge at y1.
    const round=(x0,y0,y1,sign,fromEdge)=>{
      const cx=x0-sign*corner;
      for(let i=0;i<=12;i++){const a=Math.PI/2*(fromEdge?12-i:i)/12;points.push([cx+sign*corner*Math.cos(a),y0+(y1-y0)*Math.sin(a)]);}
    };
    for(const sign of [1,-1]) {
      const x=y=>sign*sideX(y),ys=sign>0?[yHigh,yLow]:[yLow,yHigh],edges=sign>0?[top,bottom]:[bottom,top];
      round(x(ys[0]),ys[0],edges[0],sign,true);
      for(let i=1;i<steps;i++){const y=ys[0]+(ys[1]-ys[0])*i/steps;points.push([x(y),y]);}
      round(x(ys[1]),ys[1],edges[1],sign,false);
    }
    return poly(points);
  })();
  const hole=clip.union(idealHole,poly(envelope.boundary));
  attach('yoke',smoothShadeExtrusion(plate(clip.difference(outer,hole),-bodyDepth/2,bodyDepth/2)),'yoke',PALETTE.driven);
  attach('cam',plate(clip.difference(poly(outline),poly(circle([0,0],radius+.001,128))),-depth/2,depth/2),'input',PALETTE.driver);
  attach('shaft',disk(radius,-depth/2-.035,.31,128),'input',PALETTE.ink);
  // Brown hatches the exposed shaft end as a section; the model shows the
  // plain end of the shaft itself (no hatch notation).
  attach('collar',ring(radius+.001,source.collarRadius/100,.15,.30,128),'input',PALETTE.driver);
  const bearingHalfSpacing=profile.width/2+clearance,bearingHalfWidth=profile.height+.04;
  for(const [i,sign] of [1,-1].entries()) {
    const ys=[holeY[i],sign*bearingHalfSpacing].sort((a,b)=>a-b);
    attach('liner'+i,new THREE.BoxGeometry(2*bearingHalfWidth,ys[1]-ys[0],bodyDepth),'yoke',PALETTE.brass,[0,(ys[0]+ys[1])/2,0]);
  }
  blocks.input.rotation.z=source.phase;blocks.yoke.position.y=profile.amplitude;
  Object.assign(root.userData,{parts,families,blocks,source,profile,envelope,hideGround:true,profiles:{outer,hole,tracedHole,tracedOuter,idealHole,cam:outline},
    geometry:{originY,chordTolerance,depth,bodyDepth,clearance,bearingHalfSpacing,bearingHalfWidth,holeY,rodRoots,rodTips,rodRadius}});
  markShadows(root);root.updateMatrixWorld(true);
  return {root,focus:new THREE.Vector3(0,0,0),cameraDirection:new THREE.Vector3(.6,.3,10)};
}

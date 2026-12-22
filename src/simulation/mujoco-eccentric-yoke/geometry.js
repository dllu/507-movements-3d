import * as THREE from 'three';
import source from './source.js';
import {cubicPolyline} from '../cubic-polyline.js';
import {plate, poly, circle, disk, ring, polygonClipping as clip} from '../finite-plate-geometry.js';
import {PALETTE, matte, markShadows} from '../primitives.js';
import {addYokeStems} from '../eccentric-yoke-outline.js';
import {smoothShadeExtrusion} from '../smooth-extrusion.js';

export {THREE};

// Closed interpolating cubic, flattened to <= 0.1 source pixel per chord.
function outline(points) {
  const result = [], n = points.length;
  for (let i = 0; i < n; i++) {
    const [a,b,c,d] = [-1,0,1,2].map(k => points[(i+k+n)%n]);
    const controls = [b, b.map((v,k) => v+(c[k]-a[k])/6), c.map((v,k) => v-(d[k]-b[k])/6), c];
    result.push(...cubicPolyline(controls, .001).points.slice(0,-1));
  }
  return poly(result);
}

export function makeEccentricYokeGeometry() {
  const root = new THREE.Group(), parts = {}, families = {}, blocks = {};
  const attach = (name, geometry, family, color, position = [0,0,0]) => {
    if (!blocks[family]) {blocks[family] = new THREE.Group(); root.add(blocks[family]);}
    const mesh = new THREE.Mesh(geometry, matte(color, {metalness:.14, roughness:.6}));
    mesh.name = name; mesh.position.fromArray(position); blocks[family].add(mesh);
    parts[name] = mesh; families[name] = family; return mesh;
  };
  const scale = source.scale, [sx,sy] = source.shaftCenter, [cx,cy] = source.sheaveCenter;
  const offset = [(cx-sx)/scale,(sy-cy)/scale], eccentricity = Math.hypot(...offset);
  const radius = source.sheaveRadius/scale, shaftRadius = source.shaftRadius/scale;
  const depth = .24, clearance = .001;
  const yokePoint = ([x,y]) => [(x-cx)/scale,(sy-y)/scale];
  const rodRadius = source.rodRadius / scale;
  const rodTips = source.rodTips.map(x => (x-cx)/scale + Math.sign(x-cx)*.04);
  const tracedHole = outline(source.inner.map(yokePoint));
  // Brown draws both yoke outlines as smooth ovals. Each is an ellipse split
  // at its waist by a straight run: the inner run is the machined working
  // face, parallel through the eccentric center's vertical sweep with a
  // small end margin, and its elliptic ends contain the swept circle. The
  // hand-traced ink (kept as profiles.tracedHole) is lumpy and bowed.
  const workingHalfHeight = eccentricity+.01, workingRadius = radius+clearance;
  const extent = (points,k) => points.map(yokePoint).map(p=>p[k]);
  const halfSpan = values => (Math.max(...values) - Math.min(...values)) / 2;
  const oval = (halfWidth, halfHeight, straight) => {
    const points = [];
    for (const sign of [1,-1]) {
      for (let i = 0; i <= 192; i++) {
        const a = Math.PI * i / 192;
        points.push([sign * halfWidth * Math.cos(a), sign * (straight + (halfHeight - straight) * Math.sin(a))]);
      }
    }
    return poly(points);
  };
  const hole = oval(workingRadius, halfSpan(extent(source.inner,1)), workingHalfHeight);
  const width = halfSpan(extent(source.outer,0)), rodRoots = [-width,width];
  const outer = addYokeStems(oval(width, halfSpan(extent(source.outer,1)), .30), {
    axis: 'x', roots: rodRoots, tips: rodTips, halfWidth: rodRadius, fillet: .14,
  });
  const yokeProfile = clip.difference(outer,hole);
  attach('yoke',smoothShadeExtrusion(plate(yokeProfile,-depth/2,depth/2)),'yoke',PALETTE.brass);
  const sheaveProfile = clip.difference(poly(circle(offset,radius,256)),poly(circle([0,0],shaftRadius+.001,128)));
  attach('sheave',plate(sheaveProfile,-depth/2,depth/2),'input',PALETTE.driver);
  attach('shaft',disk(shaftRadius,-depth/2-.035,.30,128),'input',PALETTE.ink);
  // Brown hatches the exposed shaft end as a section; the model shows the
  // plain end of the shaft itself (no hatch notation).
  attach('collar',ring(shaftRadius+.001,source.collarRadius/scale,depth/2,.28,128),'input',PALETTE.driver);

  blocks.yoke.position.x = offset[0];
  Object.assign(root.userData,{parts,families,blocks,source,hideGround:true,
    profiles:{tracedHole,hole,outer,yoke:yokeProfile},
    geometry:{offset,eccentricity,radius,shaftRadius,depth,clearance,workingHalfHeight,rodRoots,rodTips,rodRadius}});
  markShadows(root); root.updateMatrixWorld(true);
  return {root,focus:new THREE.Vector3(),cameraDirection:new THREE.Vector3(.7,.4,10)};
}

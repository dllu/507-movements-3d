import * as THREE from 'three';
import {horizontalPlate} from './horizontal-turbine-solids.js';
import {waterVolumeMaterial} from './water-volume.js';
import {flowingSurface} from './turbine-passage-water.js';

// The casing ends against the underside of the inlet. Continue its
// inside face along that wall back to the start of the spiral.
export function voluteWater(outer, innerRadius, inlet, under, level, cycle) {
  const [left, bottom, , right] = inlet;
  const rim = [...outer];
  const xEnd = rim.at(-1)[0];
  const wall = x => [x, under[1][1] + x * (under[0][1] - under[1][1]) / under[0][0]];
  for (let i = 0; i <= 24; i++) rim.push(wall(xEnd * (1 - i / 24)));
  const inner = rim.map(([x, y]) => {
    const scale = innerRadius / Math.hypot(x, y);
    return [x * scale, y * scale];
  });

  // One open volume, including the inlet. Remove its top triangles to
  // replace them with a flow-aligned tessellation of the same boundary.
  const sides = horizontalPlate([[[...rim, bottom, left, right], inner.slice(1)]], -.74, level);
  const p = sides.attributes.position, indices = [];
  for (let i = 0; i < p.count; i += 3) {
    if ([0, 1, 2].some(k => p.getY(i + k) < level - 1e-5)) indices.push(i, i + 1, i + 2);
  }
  sides.setIndex(indices);
  const body = new THREE.Mesh(sides, waterVolumeMaterial({opacity: .36}));
  body.renderOrder = 1;
  body.userData.role = 'clockwise-water-confined-around-runner-by-volute-b';

  const xyz = [], uv = [], faces = [];
  const row = (a, b, distance, join) => {
    const n = xyz.length / 3;
    for (const pt of [a, b]) {
      xyz.push(pt[0], level, -pt[1]);
      uv.push(Math.hypot(...pt), distance * .55);
    }
    if (join) faces.push(n - 2, n, n - 1, n - 1, n, n + 1);
  };
  row(left, right, -1.95, false);
  row(bottom, rim[0], 0, true);
  let travel = 0;
  rim.forEach((point, i) => {
    if (i) travel += Math.hypot(point[0] - rim[i - 1][0], point[1] - rim[i - 1][1]);
    row(inner[i], point, travel, i !== 0);
  });
  const top = new THREE.BufferGeometry();
  top.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  top.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  top.setIndex(faces);
  top.computeVertexNormals();
  const surface = flowingSurface(top, cycle, .44);
  surface.userData.role = 'clockwise-circulation-sheet-in-volute-b';
  return {body, surface, tongue: rim[outer.length]};
}

// Each lower sector is inclined around its radial centreline. Water
// turns in over its high edge, rides the actual inclined face clockwise,
// and falls clear of the low edge through a gap in the floor spokes.
export function bucketCascade({innerRadius, level, tilt, sectorAngle, height, cycle}) {
  const xyz = [], uv = [], faces = [], alpha = [];
  const steps = 24, sin = Math.sin(tilt), cos = Math.cos(tilt);
  function row(i, sample, fade = 1) {
    for (let j = 0; j <= steps; j++) {
      const u = j / steps, k = xyz.length / 3;
      xyz.push(...sample(u));
      alpha.push(fade);
      uv.push(u, i / 36);
      if (i && j) {
        const h = k - steps - 1;
        faces.push(h - 1, k - 1, k, h - 1, k, h);
      }
    }
  }
  const lip = (u, angle) => {
    const r = .64 + .73 * u, h = r * Math.sin(angle);
    // .045 is the sector half-thickness. The visible skin rides above it.
    return new THREE.Vector3(r * Math.cos(angle), height + h * sin + .066 * cos,
      -h * cos + .066 * sin);
  };
  for (let i = 0; i < 12; i++) row(i, u => {
    const a = .71 - u * .40, t = i / 12;
    const p = new THREE.Vector3(innerRadius * Math.cos(a), level, -innerRadius * Math.sin(a));
    return p.lerp(lip(u, .34), t).toArray();
  });
  for (let i = 0; i <= 18; i++) row(i + 12, u =>
    lip(u, THREE.MathUtils.lerp(.34, -sectorAngle, i / 18)).toArray());
  for (let i = 1; i <= 20; i++) {
    const t = i * .43 / 20;
    row(i + 30, u => {
      const p = lip(u, -sectorAngle);
      p.y -= .84 * sin * t + 4.905 * t * t;
      p.z += .84 * cos * t;
      return p.toArray();
    }, 1 - THREE.MathUtils.smoothstep(t, .16, .43));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(faces);
  g.computeVertexNormals();
  const stream = flowingSurface(g, cycle, .44);
  const tint = stream.material.userData.tint.toArray();
  g.setAttribute('color', new THREE.Float32BufferAttribute(alpha.flatMap(a => [...tint, a]), 4));
  stream.material.vertexColors = true;
  stream.material.color.set(0xffffff);
  return stream;
}

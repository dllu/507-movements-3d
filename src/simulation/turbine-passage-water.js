import * as THREE from 'three';
import {waterStreamMaterial} from './water-stream.js';

// A single free surface in each open race. Its texture uses distance down
// the passage, so no submerged mesh is needed to show the flow direction.
export function flowingSurface(geometry, cycle, opacity = 0.55) {
  const material = waterStreamMaterial({opacity});
  if (!geometry.attributes.color) {
    material.vertexColors = false;
    material.color.copy(material.userData.tint);
  }
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 2;
  mesh.userData.waterStream = true;
  mesh.update = time => {
    material.map.offset.y = material.normalMap.offset.y =
      -THREE.MathUtils.euclideanModulo(time * Math.round(cycle * 1.3) / cycle, 1);
  };
  return mesh;
}

const surfaceY = 0.225;

// Match horizontalVane's planar offset, including the one-sided tangent
// at each end. theta increases counterclockwise in the engraving.
function vaneEdge(points, i, offset) {
  const a = points[Math.max(i - 1, 0)], b = points[Math.min(i + 1, points.length - 1)];
  const d = Math.hypot(b.x - a.x, b.z - a.z);
  const x = points[i].x + (b.z - a.z) * offset / d;
  const z = points[i].z - (b.x - a.x) * offset / d;
  return [Math.hypot(x, z), Math.atan2(-z, x)];
}

// Each row interpolates in polar coordinates across the passage. Keep
// both boundaries on the metal. At the sliding handoff between the two
// wheels the rows of both families finish on the same circle, left open.
function passage(rows, steps, cycle) {
  const xyz = [], uv = [], faces = [], colors = [];
  let length = 0, prev;
  rows.forEach(([r0, a0, r1, a1, y = surfaceY, alpha = 1], i) => {
    const da = THREE.MathUtils.euclideanModulo(a1 - a0, Math.PI * 2);
    const center = new THREE.Vector3((r0 + r1) / 2 * Math.cos(a0 + da / 2),
      y, -(r0 + r1) / 2 * Math.sin(a0 + da / 2));
    if (prev) length += center.distanceTo(prev);
    prev = center;
    for (let j = 0; j <= steps; j++) {
      const t = j / steps, r = THREE.MathUtils.lerp(r0, r1, t), angle = a0 + da * t;
      xyz.push(r * Math.cos(angle), y, -r * Math.sin(angle));
      uv.push(t, length * 0.6);
      colors.push(alpha);
      if (i && j) {
        const k = xyz.length / 3 - 1, h = k - steps - 1;
        faces.push(h - 1, k - 1, k, h - 1, k, h);
      }
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const mesh = flowingSurface(geometry, cycle);
  if (colors.at(-1) < 1) {
    const tint = mesh.material.userData.tint.toArray();
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors.flatMap(a => [...tint, a]), 4));
    mesh.material.vertexColors = true;
    mesh.material.color.set(0xffffff);
  }
  return mesh;
}

// The circular supply and discharge extensions share the same station
// rows as their respective vanes. The discharge can turn below the rim
// only after clearing the lower ring and backplate.
export function turbinePassages({guides, buckets, handoff, cycle, outward, root, runner}) {
  const sign = outward ? 1 : -1;
  // Common multiples of 8/18 and 16/20. Both sides of the handoff
  // must have the very same polygon even while their bodies rotate.
  const samples = outward ? 432 : 480;
  const dTheta = 2 * Math.PI / samples;
  const edge = guides[0].at(-1);
  const edgeAngle = Math.atan2(-edge.z, edge.x);
  function family(vanes, half, fixed) {
    const pitch = Math.PI * 2 / vanes.length;
    const steps = samples / vanes.length;
    return vanes.map((points, index) => {
      const next = vanes[(index + 1) % vanes.length];
      const rows = points.map((p, i) => [
        ...vaneEdge(points, i, sign * half), ...vaneEdge(next, i, -sign * half),
      ]);
      const start = Math.atan2(-points[0].z, points[0].x);
      const end = Math.atan2(-points.at(-1).z, points.at(-1).x);
      const circle = (r, angle, y, fade) => [r, angle, r, angle + pitch, y, fade];
      if (fixed) {
        if (outward) {
          rows.unshift(circle(.405, start + .31, .455), circle(.53, start + .24, .355),
            circle(.77, start + .13, .262), circle(.96, start + .045, .231));
        } else {
          // The open supply starts flush with the outer rim.
          rows.unshift(circle(3.483, start, .004), circle(3.483, start));
        }
        rows.push(circle(handoff, end));
      } else {
        rows.unshift(circle(handoff, start));
        if (outward) {
          // Radial discharge under gravity once clear of the rim.
          for (let i = 0; i <= 20; i++) {
            const t = i / 20;
            rows.push(circle(3.10 + .56 * t, end, surfaceY - .63 * t * t,
              1 - THREE.MathUtils.smoothstep(t, .23, 1)));
          }
        } else {
          rows.push(circle(1.80, end), circle(1.73, end, .205), circle(1.65, end, .14),
            circle(1.58, end, .035), circle(1.5, end, -.14), circle(1.44, end, -.34),
            circle(1.40, end, -.59, .8), circle(1.37, end, -.89, .42), circle(1.35, end, -1.20, 0));
        }
      }
      const sheet = passage(rows, steps, cycle);
      sheet.userData.role = `water-sheet-through-${fixed ? 'guide' : 'runner-bucket'}-passage-${index + 1}`;
      if (!fixed) {
        const {position, uv} = sheet.geometry.attributes;
        const scroll = sheet.update;
        sheet.update = time => {
          scroll(time);
          // Sample the fixed perimeter in runner coordinates. Only the
          // terminal row slides, by at most half a subdivision.
          const shift = THREE.MathUtils.euclideanModulo(
            edgeAngle - start - runner.rotation.y + dTheta / 2, dTheta) - dTheta / 2;
          for (let j = 0; j <= steps; j++) {
            const a = start + shift + j * dTheta;
            position.setXYZ(j, handoff * Math.cos(a), surfaceY, -handoff * Math.sin(a));
            uv.setX(j, j / steps + shift / pitch);
          }
          position.needsUpdate = uv.needsUpdate = true;
        };
      }
      (fixed ? root : runner).add(sheet);
      return sheet;
    });
  }
  return {flowSheets: family(guides, .038, true), runnerSheets: family(buckets, .032, false)};
}

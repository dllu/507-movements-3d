import * as THREE from 'three';
import {plate} from './finite-plate-geometry.js';
import {waterVolumeMaterial} from './water-volume.js';
import {flowingStreamSurface} from './flowing-stream-surface.js';

// Use the same cut plane for the two races and the moving loads. It lies
// between the cheeks and just inside the two rims at z = +/- .47.
const width = .458;
const wallDepth = .0479; // .0475 board half-thickness plus chord clearance
const segments = 14;
const origin = new THREE.Vector2();

function buffer(triangles) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(triangles * 9), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(triangles * 9), 3));
  return g;
}

export function cellBuffer() {
  // Two arcs plus clipping points and the headrace boundary stations.
  return buffer(4 * (2 * (segments + 1) + 4 + 25));
}

// Write only exposed faces. In particular there is no horizontal plane
// under a cell as it drains and no inlet wall inside the incoming charge.
function writer(mesh, center = origin, start = 0) {
  const g = mesh.geometry, {position, normal} = g.attributes;
  let count = start;
  function vertex(p, z, nx, ny, nz) {
    position.setXYZ(count, p.x - center.x, p.y - center.y, z);
    normal.setXYZ(count++, nx, ny, nz);
  }
  function wall(a, b) {
    const length = a.distanceTo(b);
    if (length < 1e-7) return;
    const x = (b.y - a.y) / length, y = (a.x - b.x) / length;
    vertex(a, -width, x, y, 0);
    vertex(b, -width, x, y, 0);
    vertex(b, width, x, y, 0);
    vertex(a, -width, x, y, 0);
    vertex(b, width, x, y, 0);
    vertex(a, width, x, y, 0);
  }
  function finish() {
    g.setDrawRange(0, count);
    position.needsUpdate = normal.needsUpdate = true;
    g.computeBoundingSphere();
  }
  return {vertex, wall, finish};
}

function clip(points, level, above) {
  const result = [];
  for (const [i, a] of points.entries()) {
    const b = points[(i + 1) % points.length];
    if (above ? a.y >= level : a.y <= level) result.push(a);
    if ((a.y - level) * (b.y - level) < 0) {
      const cut = a.clone().lerp(b, (level - a.y) / (b.y - a.y));
      cut.y = level;
      result.push(cut);
    }
  }
  return result;
}

// A race has one open boundary along which the cells move. The first
// edges of the profile trace that boundary from the bed to the surface.
// Keep the rest of the geometry fixed and trim the edge at each contact.
function race(profile, boundary, cycle, speed) {
  const g = plate([[profile]], -width, width);
  const {position, normal} = g.attributes;
  const body = new THREE.Mesh(buffer(position.count / 3 + 90), waterVolumeMaterial({opacity: .42}));
  let start = 0;
  for (let i = 0; i < position.count; i += 3) {
    if (Math.abs(normal.getZ(i)) < .01 &&
        [i, i + 1, i + 2].every(j => boundary(position.getX(j), position.getY(j)))) continue;
    for (let j = i; j < i + 3; j++) {
      body.geometry.attributes.position.copyAt(start, position, j);
      body.geometry.attributes.normal.copyAt(start++, normal, j);
    }
  }
  g.dispose();
  body.renderOrder = 1;
  flowingStreamSurface({body, start: new THREE.Vector3(1, 0, 0), end: new THREE.Vector3(),
    halfWidth: width, speed, cyclePeriod: cycle});

  const close = (mouth, ends, cuts) => {
    const {wall, finish} = writer(body, origin, start);
    const intervals = cuts.sort((a, b) => a[0] - b[0]);
    // Follow the exact sampled boundary, stopping and restarting at
    // moving contacts. No sliding cap follows the submerged part.
    const nodes = [...ends, ...intervals.flat()].sort((a, b) => a - b);
    for (let i = 1; i < nodes.length; i++) {
      const a = nodes[i - 1], b = nodes[i], mid = (a + b) / 2;
      if (intervals.some(([lo, hi]) => lo <= mid && mid <= hi)) continue;
      wall(mouth(b), mouth(a));
    }
    finish();
  };
  return {body, close};
}

export function breastRaces({head, tail, lip, radius, right, left, bed, bottomAngle, cycle, floatCount}) {
  const onHead = y => new THREE.Vector2(Math.sqrt(radius * radius - y * y), y);
  const onTail = x => new THREE.Vector2(x, tail);
  const headEdges = Array.from({length: 25}, (_, i) => THREE.MathUtils.lerp(lip, head, i / 24));
  // Match the race's actual polygon chords even between stations. Two
  // independently tessellated arcs would leave slivers at the moving join.
  const onMouth = y => {
    const n = THREE.MathUtils.clamp((y - lip) / (head - lip) * 24, 0, 24);
    const j = Math.min(23, Math.floor(n));
    return onHead(headEdges[j]).lerp(onHead(headEdges[j + 1]), n - j);
  };
  const tailEdges = [left, onHead(tail).x];
  const headrace = race([[right, lip], ...headEdges.map(y => onHead(y).toArray()), [right, head]],
    (x, y) => Math.abs(Math.hypot(x, y) - radius) < 1e-5, cycle, 1.6);
  const bottom = Array.from({length: 48}, (_, i) => {
    const a = THREE.MathUtils.lerp(Math.asin(tail / radius), bottomAngle, (i + 1) / 48);
    return [radius * Math.cos(a), radius * Math.sin(a)];
  });
  const tailrace = race([[left, tail], [tailEdges[1], tail], ...bottom, [left, bed]],
    (x, y) => Math.abs(y - tail) < 1e-5, cycle, 1.1);

  function update(states, meshes) {
    const inlets = [], outlets = [];
    states.forEach(({waterFill, worldAngle, center}, i) => {
      const mesh = meshes[i];
      mesh.visible = waterFill > .002;
      if (!mesh.visible) return;
      const arc = r => {
        const half = Math.PI / floatCount - Math.asin(wallDepth / r);
        return Array.from({length: segments + 1}, (_, k) => {
          const a = worldAngle + half * (2 * k / segments - 1);
          return new THREE.Vector2(r * Math.cos(a), r * Math.sin(a));
        });
      };
      // Clear the inner drum and the rounded edge of its axial rings.
      const sector = [...arc(radius), ...arc(1.848).reverse()];
      const ys = sector.map(p => p.y);
      // In communication with the race, immersion sets the waterline.
      // The weight schedule continues to ramp as the lip closes the cell.
      const closing = center.x > 0 && center.y > -.80;
      const fill = closing ? THREE.MathUtils.smoothstep(waterFill, 0, .70) : waterFill;
      const level = Math.min(head, THREE.MathUtils.lerp(Math.min(...ys), Math.max(...ys), fill));
      const clipped = clip(clip(sector, level, false), tail, true);
      const outer = p => p.x > 0 && p.length() > radius - .0004;
      const wet = [];
      for (const [j, a] of clipped.entries()) {
        const b = clipped[(j + 1) % clipped.length];
        wet.push(outer(a) && a.y >= lip ? onMouth(a.y) : a);
        if (outer(a) && outer(b) && b.y > lip && b.y > a.y) {
          for (const edge of headEdges) if (edge > a.y && edge < b.y) wet.push(onHead(edge));
        }
      }
      const {wall, vertex, finish} = writer(mesh, center);
      if (wet.length >= 3) {
        for (const tri of THREE.ShapeUtils.triangulateShape(wet, [])) {
          for (const j of tri) vertex(wet[j], width, 0, 0, 1);
          for (const j of tri.reverse()) vertex(wet[j], -width, 0, 0, -1);
        }
        for (const [j, a] of wet.entries()) {
          const b = wet[(j + 1) % wet.length];
          if (a.y === tail && b.y === tail) {
            outlets.push([Math.min(a.x, b.x), Math.max(a.x, b.x)]);
          } else if (outer(a) && outer(b) && b.y > lip && b.y > a.y) {
            inlets.push([Math.max(lip, a.y), b.y]);
            if (a.y < lip) wall(a, onHead(lip));
          } else wall(a, b);
        }
      }
      finish();
    });
    headrace.close(onMouth, headEdges, inlets);
    tailrace.close(onTail, tailEdges, outlets);
  }
  return {update, headraceWater: headrace.body, tailrace: tailrace.body};
}

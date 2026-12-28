import * as THREE from 'three';
import { circle } from './finite-plate-geometry.js';
import { waterStreamMaterial } from './water-stream.js';

// Build only the exposed skin. In particular, adjacent runs have common
// edges, not two transparent end faces. Plans are in the pump's X,Z plane.
function skin() {
  const positions = [], indices = [];
  function face(loop, y, up, holes = []) {
    const vectors = ring => ring.map(([x, z]) => new THREE.Vector2(x, z));
    const base = positions.length / 3;
    for (const ring of [loop, ...holes]) for (const [x, z] of ring) positions.push(x, y, z);
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(vectors(loop), holes.map(vectors))) {
      indices.push(base + a, base + (up ? c : b), base + (up ? b : c));
    }
  }
  function strip(rows) {
    const base = positions.length / 3;
    for (const [a, b] of rows) positions.push(...a, ...b);
    for (let j = base; j < positions.length / 3 - 2; j += 2) {
      indices.push(j, j + 1, j + 2, j + 2, j + 1, j + 3);
    }
  }
  function walls(loop, low, high, closed = true, smooth = false) {
    const rows = loop.map(([x, z]) => [[x, low, z], [x, high, z]]);
    if (closed) rows.push(rows[0]);
    if (smooth) strip(rows);
    else for (let i = 1; i < rows.length; i++) strip([rows[i - 1], rows[i]]);
  }
  function finish(start = 0, end = indices.length) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    geometry.userData.portRange = {start, end};
    return geometry;
  }
  return {face, walls, strip, finish, count: () => indices.length};
}

// Put each optional patch at the beginning or end of the index buffer.
// Changes of occupancy then need neither geometry rebuilds nor extra draws.
export function openPorts(geometry, bottomOpen, topOpen) {
  const {start, end} = geometry.userData.portRange;
  const first = bottomOpen ? start : 0;
  geometry.setDrawRange(first, (topOpen ? end : geometry.index.count) - first);
}

// Three's 64-sided lathe has vertices on both section edges.
const bore = (x, radius) => circle([x, 0], radius, 64);
const back = (x, radius) => bore(x, radius).slice(32).concat([[x + radius, 0]]);
const front = (x, radius) => bore(x, radius).slice(0, 33);

export function intakePool(outline, g) {
  const {leftLegX: x, cylinderInnerRadius: r, groundY, reservoirSurfaceY: level} = g;
  const bottom = groundY - level, foot = g.cylinderBottomY - level;
  const outside = back(x, r + 0.06), inside = back(x, r);
  const pool = skin();
  pool.face(outline, bottom, false);
  pool.walls(outline, bottom, 0);
  const entry = front(x, g.diskRadius);
  pool.face(outline, 0, true, [[...outside, ...entry]]);
  // The annular wall displaces the water down to its submerged foot.
  // Leave the inner half circle open at pool level for the column.
  const socket = [...outside, ...inside.reverse()];
  pool.face(socket, foot, true);
  pool.walls(socket.reverse(), foot, 0);
  const end = pool.count();
  pool.face(entry, 0, true);
  return pool.finish(0, end);
}

export function plugSection(radius) {
  const section = skin(), arc = back(0, radius);
  section.face(arc, -0.5, false);
  const cap = section.count();
  section.walls(arc, -0.5, 0.5, false, true);
  section.walls([arc.at(-1), arc[0]], -0.5, 0.5, false);
  const end = section.count();
  section.face(arc, 0.5, true);
  return section.finish(cap, end);
}

export function deliverySheet(g, {right, halfWidth, lip, floor, bankTop, bankLeft}) {
  const {leftLegX: x, cylinderInnerRadius: radius, diskRadius, cylinderTopY: underside} = g;
  const sheet = skin(), depth = 0.105, level = floor + depth;
  // At the opening the rear half continues into the cutaway column.
  // The front half is visible from underneath, through the floor bore.
  sheet.face(front(x, diskRadius), underside, false);
  const start = sheet.count();
  sheet.face([...front(x, radius), ...front(x, diskRadius).reverse()], underside, false);
  sheet.walls(bore(x, radius), underside, floor, true, true);
  const box = [[lip, -halfWidth], [right, -halfWidth], [right, halfWidth], [lip, halfWidth]];
  sheet.face(box, floor, false, [bore(x, radius)]);
  sheet.face(box, level, true, [bore(x, diskRadius)]);
  sheet.walls(box, floor, level, false);

  // The short step down on to the bank is rounded at both ends. The
  // spreading current thins inversely with width at uniform stream speed.
  const rows = [];
  for (let i = 0; i <= 32; i++) {
    const run = i / 64;
    const width = THREE.MathUtils.lerp(halfWidth, 0.46, THREE.MathUtils.smoothstep(run, 0, 0.46));
    const low = THREE.MathUtils.lerp(floor, bankTop, THREE.MathUtils.smoothstep(run, 0, 0.26));
    rows.push({x: lip - run, low, high: low + depth * halfWidth / width, width});
  }
  rows.push({...rows.at(-1), x: bankLeft});
  sheet.strip(rows.map(({x, high, width: w}) => [[x, high, w], [x, high, -w]]));
  sheet.strip(rows.map(({x, low, width: w}) => [[x, low, -w], [x, low, w]]));
  sheet.strip(rows.map(({x, low, high, width: w}) => [[x, low, w], [x, high, w]]));
  sheet.strip(rows.map(({x, low, high, width: w}) => [[x, high, -w], [x, low, -w]]));
  const last = rows.at(-1);
  sheet.walls([[bankLeft, last.width], [bankLeft, -last.width]], bankTop, last.high, false);
  const end = sheet.count();
  sheet.face(bore(x, diskRadius), level, true);
  const geometry = sheet.finish(start, end);
  const material = waterStreamMaterial({opacity: 0.58, color: 0x3098be});
  material.side = THREE.FrontSide;
  const {position, normal} = geometry.attributes, colors = [], uv = [];
  // Mean downstream velocity Q/A. Choose a whole number of texture
  // repeats per wheel revolution so the streaks also loop on playback.
  const speed = g.theoreticalFlowRate / (2 * halfWidth * depth);
  const rate = Math.round(speed / 0.8 * g.cycleDuration) / g.cycleDuration;
  for (let i = 0; i < position.count; i++) {
    // The sheet leaves horizontally. Match both sides of the lip exactly,
    // independent of the spacing of samples in the falling section.
    if (position.getX(i) === Math.fround(lip)) {
      normal.setXYZ(i, 0, Math.round(normal.getY(i)), Math.round(normal.getZ(i)));
    }
    material.userData.tint.toArray(colors, i * 3);
    uv.push(position.getZ(i) / (2 * halfWidth), (lip - position.getX(i)) * rate / speed);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));

  const stream = new THREE.Mesh(geometry, material);
  stream.userData.waterStream = true;
  stream.userData.level = level;
  stream.streakRate = rate;
  stream.renderOrder = 2;
  stream.update = time => {
    const offset = -THREE.MathUtils.euclideanModulo(time * rate, 1);
    material.map.offset.y = material.normalMap.offset.y = offset;
  };
  return stream;
}

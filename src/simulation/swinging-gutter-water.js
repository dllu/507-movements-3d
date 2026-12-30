import * as THREE from 'three';
import { waterVolumeMaterial } from './water-volume.js';

// No. 461. A box always holds a sump below its outlet. A stroke transfers
// one charge, through a finite passage, to the next box or to the open air.
// Use swept volume as the coordinate along a run so that water speeds up
// through the narrower check throat. Integrate the tapered head and tail
// to get the amounts leaving and entering the two boxes independently.
const charge = 0.056;
const ramp = 0.006;
const start = 0.265, finish = 1 - start;
const clamp = (x) => THREE.MathUtils.clamp(x, 0, 1);
function passed(x) {
  if (x <= 0) return 0;
  if (x < ramp) return 0.5 * x * x / ramp;
  if (x < charge) return x - ramp / 2;
  if (x < charge + ramp) return charge - 0.5 * (charge + ramp - x) ** 2 / ramp;
  return charge;
}
const section = x => clamp(Math.min(x, charge + ramp - x) / ramp);

// All water is extruded along the spindle. Share the two rims between
// adjacent spans, without any faces across the inside of a bend.
function prism(parentMaterial, role, maxTriangles) {
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array(maxTriangles * 9), 3);
  geometry.setAttribute('position', position.setUsage(THREE.DynamicDrawUsage));
  const mesh = new THREE.Mesh(geometry, parentMaterial);
  mesh.userData.role = role;
  mesh.renderOrder = 1;
  mesh.frustumCulled = false;
  let n = 0;
  function point(p, z) {
    position.setXYZ(n++, p.x, p.y, z);
  }
  function face(a, b, c, lo, hi) {
    if (a.distanceToSquared(b) < 1e-20 || b.distanceToSquared(c) < 1e-20 || c.distanceToSquared(a) < 1e-20) return;
    point(a, hi); point(b, hi); point(c, hi);
    point(a, lo); point(c, lo); point(b, lo);
  }
  function wall(a, b, lo, hi) {
    if (a.distanceToSquared(b) < 1e-20) return;
    point(a, lo); point(b, lo); point(b, hi);
    point(a, lo); point(b, hi); point(a, hi);
  }
  function commit() {
    mesh.visible = n > 0;
    geometry.setDrawRange(0, n);
    if (n) {
      for (let i = n; i < position.count; i++) position.copyAt(i, position, 0);
      position.needsUpdate = true;
      geometry.computeVertexNormals();
    }
    n = 0;
  }
  return { mesh, face, wall, commit };
}

// Trim the rectangular opening out of a prism wall. The water changes depth
// between a narrow run and a full-depth box, with no end cap inside either.
function wallWithPort(body, p, q, z0, z1, port) {
  if (port) {
    const { low, high, run } = port;
    const edge = q.clone().sub(p);
    const u = low.clone().sub(p), v = high.clone().sub(p);
    if (Math.abs(edge.cross(u)) < 1e-11 && Math.abs(edge.cross(v)) < 1e-11) {
      const a = clamp(u.dot(edge) / edge.lengthSq()), b = clamp(v.dot(edge) / edge.lengthSq());
      if (Math.abs(a - b) > 1e-9) {
        const l = p.clone().lerp(q, Math.min(a, b)), r = p.clone().lerp(q, Math.max(a, b));
        body.wall(p, l, z0, z1);
        body.wall(l, r, z0, run.z0);
        body.wall(l, r, run.z1, z1);
        body.wall(r, q, z0, z1);
        return;
      }
    }
  }
  body.wall(p, q, z0, z1);
}

// After the elbow the stream falls vertically. Water arriving from the
// diagonal runs down the floor of the tipped receiver. Stop either stream
// at the moving free surface. Its airborne volume belongs to the charge,
// so the pool only starts rising once the leading edge has landed.
function inlet(body, port, normal, volume, sump, levelAt) {
  const { run, low, high } = port;
  const down = run.half ? new THREE.Vector2(1, 0) : normal.clone().negate();
  const slope = -normal.dot(down);
  const cross = Math.abs(high.clone().sub(low).cross(down)) * (run.z1 - run.z0);
  const h0 = normal.dot(low), h1 = normal.dot(high);
  const meanHeight = level => {
    const x = h0 - level, y = h1 - level;
    if (x <= 0 && y <= 0) return 0;
    if (x >= 0 && y >= 0) return (x + y) / 2;
    return 0.5 * Math.max(x, y) ** 2 / Math.abs(x - y);
  };
  const extra = v => cross * meanHeight(levelAt(v)) / slope;
  if (extra(volume) === 0) return { level: levelAt(volume) };
  const landed = volume - sump >= extra(sump);
  let l = sump, r = volume;
  if (landed) {
    for (let i = 0; i < 22; i++) {
      const mid = (l + r) / 2;
      if (mid + extra(mid) < volume) l = mid;
      else r = mid;
    }
  }
  const level = levelAt(l);
  const reach = landed ? Infinity : (volume - sump) / cross;
  // Clip off the submerged part of a partially flooded inlet.
  let p = low, q = high;
  if (h0 < level) p = low.clone().lerp(high, (level - h0) / (h1 - h0));
  if (h1 < level) q = high.clone().lerp(low, (level - h1) / (h0 - h1));
  if (!run.half) [p, q] = [q, p];
  // As the lower corner touches down, the leading edge tilts until
  // the whole section meets the pool. Preserve its mean reach.
  const dp = (normal.dot(p) - level) / slope, dq = (normal.dot(q) - level) / slope;
  const a = p.clone().addScaledVector(down, Math.min(dp, Math.max(reach, 2 * reach - dq)));
  const b = q.clone().addScaledVector(down, Math.min(dq, Math.max(reach, 2 * reach - dp)));
  body.face(p, a, b, run.z0, run.z1);
  body.face(p, b, q, run.z0, run.z1);
  body.wall(p, a, run.z0, run.z1);
  body.wall(b, q, run.z0, run.z1);
  if (!landed) body.wall(a, b, run.z0, run.z1);
  return { level, impact: landed ? { low: a, high: b, run } : null };
}

// Invert the area below a horizontal plane in a tilted rectangle. The
// distribution of height is the convolution of two uniform intervals.
// This also covers a perfectly level box, without dividing by its slope.
function writeBox(body, box, volume, angle, pivotY, z0, z1, port, poolLevel) {
  const { hx, hy, centre, orientation, corners } = box;
  const a = Math.sin(angle + orientation), b = Math.cos(angle + orientation);
  const x = 2 * hx * Math.abs(a), y = 2 * hy * Math.abs(b);
  const m = Math.min(x, y), M = Math.max(x, y);
  const levelAt = v => {
    const f = v / box.capacity, t = Math.min(f, 1 - f);
    const h = 2 * M * t < m ? Math.sqrt(2 * m * M * t) : M * t + m / 2;
    return (f < 0.5 ? 1 : -1) * (h - (x + y) / 2);
  };
  const { level, impact } = port?.incoming
    ? inlet(body, port, new THREE.Vector2(a, b), volume, box.sump, levelAt)
    : { level: levelAt(volume) };
  const rim = [];
  let p = corners.at(-1), d = a * p.x + b * p.y - level;
  for (const q of corners) {
    const e = a * q.x + b * q.y - level;
    if (d * e < 0) rim.push(p.clone().lerp(q, d / (d - e)));
    if (e <= 0) rim.push(q);
    p = q; d = e;
  }
  const surface = pivotY + centre.x * Math.sin(angle) + centre.y * Math.cos(angle) + level;
  // A flooded scoop has no second free surface inside it.
  body.mesh.userData.waterSurface.levels.x = volume >= box.capacity - 1e-12 ? poolLevel : surface;
  for (let i = 0; i < rim.length; i++) {
    const start = rim[i], end = rim[(i + 1) % rim.length];
    const top = Math.abs(a * start.x + b * start.y - level) < 1e-10 && Math.abs(a * end.x + b * end.y - level) < 1e-10;
    wallWithPort(body, start, end, z0, z1, top ? impact : port);
    if (i >= 2) body.face(rim[0], rim[i - 1], rim[i], z0, z1);
  }
  body.commit();
}

// Sections are ordered floor to ceiling. At the elbow the two edges turn
// together and the last section is mitred to the inclined box wall.
function writeChannel(body, run, { head, volume }) {
  if (volume < 1e-10) { body.commit(); return; }
  const { stations, z0, z1, half } = run;
  const first = Math.max(0, head - charge - ramp), last = Math.min(head, run.capacity);
  let prev;
  const add = (low, high, q) => {
    const upper = low.clone().lerp(high, section(head - q));
    const a = half ? low : upper, b = half ? upper : low;
    if (prev) {
      body.face(prev.a, a, b, z0, z1);
      body.face(prev.a, b, prev.b, z0, z1);
      body.wall(prev.a, a, z0, z1);
      body.wall(b, prev.b, z0, z1);
    } else if (first === 0 && run.from === null) body.wall(b, a, z0, z1);
    prev = { a, b };
  };
  const cuts = [first, head - charge, head - ramp, last];
  for (let i = 1; i < stations.length; i++) {
    const a = stations[i - 1], b = stations[i];
    if (b.q <= first || a.q >= last) continue;
    if (a.q > first) add(a.low, a.high, a.q);
    for (const q of cuts) {
      if (q < first || q > last || q < a.q || q > b.q) continue;
      if (q === b.q && q !== last || q === a.q && q !== first) continue;
      const u = (q - a.q) / (b.q - a.q);
      add(a.low.clone().lerp(b.low, u), a.high.clone().lerp(b.high, u), q);
    }
  }
  body.commit();
}

export function gutterWater({
  cycleDuration, gutterPivot, reservoirSurfaceY, layers, wallThickness, boreHalfWidth, flapFrames,
  rightBoxes, leftBoxes, rightBoxHalf, leftBoxHalf, diagonalAngle,
  elbows, topOutlet, freeTop, lowerMouth,
}) {
  const z0 = layers.back.z0 + 0.002, z1 = layers.front.z1 - 0.002;
  const boxes = [...rightBoxes, ...leftBoxes].map((centre, i) => {
    const left = i >= rightBoxes.length;
    const [hx, hy] = (left ? [leftBoxHalf, leftBoxHalf] : rightBoxHalf).map(r => r - wallThickness);
    const orientation = left ? diagonalAngle : 0;
    const corners = [[-hx, -hy], [hx, -hy], [hx, hy], [-hx, hy]].map(([x, y]) => new THREE.Vector2(x, y));
    return {
      centre, hx, hy, orientation, corners, path: (i + 1) % 2,
      sump: left ? 0.029 : 0.035, capacity: 4 * hx * hy * (z1 - z0),
    };
  });
  // Size the open corner to leave one charge above the sump when the
  // low edge clears the pool. At this angle the waterline intersects both
  // upright walls, so the mean depth determines the retained volume.
  const scoop = boxes[0];
  const level = scoop.hy * (2 * (charge + scoop.sump) / scoop.capacity - 1);
  const { x, y } = scoop.centre;
  const pool = reservoirSurfaceY - gutterPivot.y;
  const exitAngle = Math.asin(pool / Math.hypot(x, y + level)) - Math.atan2(y + level, x);
  const scoopLip = new THREE.Vector3(x + scoop.hx, y + level - scoop.hx * Math.tan(exitAngle), 0);

  // During immersion, integrate the rectangle below the actual pool
  // surface. Allow a short filling interval as the lip first dips. On
  // exit, the excess drains back into the pool over that same lip.
  function scoopPickup(angle, entering) {
    const a = Math.sin(angle), b = Math.cos(angle);
    const immersion = pool - scoopLip.x * a - scoopLip.y * b;
    if (immersion <= 0) return entering ? 0 : charge;
    const dx = Math.abs(scoop.hx * a), dy = Math.abs(scoop.hy * b);
    const dry = x * a + y * b + dx + dy - pool;
    if (dry <= 0) return scoop.capacity - scoop.sump;
    const small = Math.min(dx, dy), large = Math.max(dx, dy);
    const fraction = dry < 2 * small ? dry * dry / (8 * dx * dy) : (dry - small) / (2 * large);
    const filling = entering ? THREE.MathUtils.smootherstep(immersion, 0, 0.087) : 1;
    return filling * (scoop.capacity * (1 - fraction) - scoop.sump);
  }

  const mat = waterVolumeMaterial({ opacity: 0.59 });
  const vessels = boxes.map(({ centre, orientation }, i) => {
    const body = prism(mat, 'water-held-in-gutter-box-' + i, 44);
    body.mesh.position.copy(centre);
    body.mesh.rotation.z = orientation;
    body.mesh.userData.waterSurface = { levels: new THREE.Vector2() };
    return body;
  });
  const floor = -boreHalfWidth + 0.003, roof = boreHalfWidth - 0.018;
  const channels = [];
  const outlets = [];
  const c = Math.cos(diagonalAngle), s = Math.sin(diagonalAngle);
  const halfTime = cycleDuration / 2;
  // First the six front runs R[k] -> L[k], then the back runs from the
  // dipping mouth and L[k] to R[k+2]. The final run on each side pours.
  for (let i = 0; i < 12; i++) {
    const half = Number(i >= 6), row = i % 6, pouring = row === 5;
    const layer = half ? layers.back : layers.front;
    const depth = layer.z1 - layer.z0 - 0.006;
    const from = i === 6 ? null : half ? i - 1 : i;
    const to = pouring ? null : half ? row + 1 : row + 6;
    const direction = new THREE.Vector3(half ? c : -1, half ? s : 0, 0);
    const up = new THREE.Vector3(half ? -s : 0, half ? c : 1, 0);
    const origin = from === null ? lowerMouth : boxes[from].centre.clone().addScaledVector(direction, boxes[from].hx);
    const end = pouring ? (half ? freeTop : topOutlet) : (half ? boxes[to].centre : elbows[row]);
    const length = origin.distanceTo(end);
    const stations = [];
    const point = (d, h) => origin.clone().addScaledVector(direction, d).addScaledVector(up, h);
    const add = (low, high) => {
      const last = stations.at(-1);
      if (!last) { stations.push({ low, high, q: 0 }); return; }
      // Volume is linear in distance in the straight bore. Resolve the
      // short contractions and turns more finely for the tapered ends.
      const dl = low.clone().sub(last.low), dh = high.clone().sub(last.high);
      const n = dl.distanceToSquared(dh) < 1e-12 ? 1 : 12;
      for (let j = 1; j <= n; j++) {
        const prev = stations.at(-1);
        const l = last.low.clone().lerp(low, j / n), h = last.high.clone().lerp(high, j / n);
        const a = h.clone().sub(prev.low), b = l.clone().sub(prev.high);
        const q = prev.q + 0.5 * Math.abs(a.cross(b).z) * depth;
        stations.push({low: l, high: h, q});
      }
    };
    const straight = (d, low = floor, high = roof) => add(point(d, low), point(d, high));
    if (from === null) straight(0);
    else {
      // The water leaving a low box draws down over its outlet sill.
      straight(0, floor, half ? -0.021 : -0.006);
      straight(0.50);
    }
    if (pouring) straight(length);
    else {
      const frame = flapFrames.find(f => f.seatCentre.distanceTo(end) < 0.41 && f.openHalf === half);
      const seat = length - frame.inset;
      // Rise over the stop and pass beneath the raised leaf and its boss.
      straight(seat - 0.25);
      straight(seat - 0.048, -0.04, 0.021);
      straight(seat + 0.014, -0.04, 0.021);
      straight(seat + 0.09, half ? floor : -0.039, 0.021);
      if (half) {
        const boundary = h => point(length + (s * h - boxes[to].hx) / c, h);
        add(boundary(floor), boundary(0.021));
      } else {
        // Bend down through the stub and meet the canted inlet.
        add(point(length - 0.039, -0.039), point(length + 0.021, 0.021));
        const boundary = h => boxes[to].centre.clone().add(new THREE.Vector3(-h, (boxes[to].hy - s * h) / c, 0));
        add(boundary(-0.039), boundary(0.021));
      }
    }
    const capacity = stations.at(-1).q;
    const path = half ? row % 2 : (row + 1) % 2;
    const initial = from === null ? charge + ramp : 0;
    const distance = capacity + charge + ramp - initial;
    const run = {
      half, from, to, path, direction, stations, capacity, initial, distance,
      z0: layer.z0 + 0.003, z1: layer.z1 - 0.003,
    };
    if (pouring) {
      const rate = distance / ((finish - start) * halfTime);
      const window = [(half + start) * halfTime + capacity / rate, (half + finish) * halfTime];
      outlets.push({
        direction, point: end, up, depth, floor, height: roof - floor, window,
        speed: rate / (depth * (roof - floor)), zCentre: (run.z0 + run.z1) / 2,
        fractionAt: time => section(rate * (time - window[0])), sprayLife: 0.3,
      });
    }
    channels.push(run);
  }
  const runs = channels.map((run, i) => prism(mat, 'water-in-gutter-run-' + i, 12 * (run.stations.length + 4)));
  function at(half, u, angle) {
    const travel = clamp((u - start) / (finish - start));
    const boxVolumes = boxes.map((box, i) => box.sump + (i < 6 ? charge : 0));
    const serpentines = [0, 1].map(() => ({ inventory: 0, poured: 0, scooped: 0 }));
    // Water enters the immersed bottom diagonal from the pool. With the
    // mouth rising through level the load is already in the pipe. On the
    // return stroke it dips again and primes the beginning of the next cycle.
    const prime = 0.025;
    const dip = (a, b) => THREE.MathUtils.smootherstep(u, a, b);
    const pickup = half ? (charge - prime) * dip(0.06, 0.19) : 0;
    const recharge = half ? prime * dip(0.84, 0.97) : 0;
    serpentines[0].scooped = pickup + recharge;
    serpentines[1].scooped = half ? scoopPickup(angle, u < 0.5) : 0;
    boxVolumes[0] += serpentines[1].scooped;
    const transfers = channels.map(run => {
      const { from, to, path, capacity } = run;
      // The first diagonal already contains a charge at the start of
      // its stroke and has no upstream box to drain. Let it empty into
      // the second right box during the descent, before the return.
      const progress = run.half !== half ? half : from === null
        ? clamp((u - start) / (0.51 - start)) : travel;
      let head = run.initial + run.distance * progress;
      if (from === null && progress === 0) {
        // Inverse of passed() on the straight portion of the charge.
        head = prime + pickup + ramp / 2;
        if (prime + pickup > charge - ramp / 2) head = charge + ramp - Math.sqrt(2 * ramp * Math.max(0, charge - prime - pickup));
      }
      const released = passed(head), delivered = passed(head - capacity);
      if (from !== null) boxVolumes[from] -= released;
      if (to !== null) boxVolumes[to] += delivered;
      else serpentines[path].poured += delivered;
      const volume = released - delivered;
      serpentines[path].inventory += volume;
      if (from === null && recharge > 0) {
        head = recharge < ramp / 2 ? Math.sqrt(2 * ramp * recharge) : recharge + ramp / 2;
        serpentines[path].inventory += recharge;
        return { head, released, delivered, volume: recharge };
      }
      return { head, released, delivered, volume };
    });
    boxes.forEach(({ path }, i) => { serpentines[path].inventory += boxVolumes[i]; });
    return { boxVolumes, transfers, serpentines };
  }
  const origin = new THREE.Vector2();
  function write({ swingAngle, boxVolumes, transfers }) {
    const ports = [];
    channels.forEach((run, i) => {
      const { head } = transfers[i];
      const attach = (index, station, incoming) => {
        const fill = section(head - station.q);
        if (index === null || fill < 1e-8) return;
        const { centre, orientation } = boxes[index];
        const local = p => new THREE.Vector2(p.x - centre.x, p.y - centre.y).rotateAround(origin, -orientation);
        const low = local(station.low), high = local(station.high);
        ports[index] = { low, high: high.lerp(low, 1 - fill), incoming, run };
      };
      attach(run.from, run.stations[0], false);
      attach(run.to, run.stations.at(-1), true);
    });
    vessels.forEach((body, i) => writeBox(body, boxes[i], boxVolumes[i], swingAngle, gutterPivot.y, z0, z1, ports[i], reservoirSurfaceY));
    runs.forEach((body, i) => writeChannel(body, channels[i], transfers[i]));
  }
  return { boxes, channels, charge, outlets, scoopLip, at, write,
    boxWater: vessels.map(body => body.mesh), channelWater: runs.map(body => body.mesh) };
}

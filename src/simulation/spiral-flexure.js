import { Vector3 } from 'three';

// Inextensible, planar hairspring with its inner collet turned through
// 'angle' and its outer end clamped. Each reference chord rotates as a
// rigid piece. Use the small-deflection bending modes of a uniform strip:
// a constant end moment gives a turn linear in arc length. Unit x/y forces
// give curvature changes proportional to y and -x (moment arms). Integrate
// those once and subtract their end slopes to preserve both clamp angles.
export function makeSpiralFlexure(reference, { pinned = false } = {}) {
  const start = reference[0], end = reference.at(-1);
  const spans = [];
  let s = 0, a = 0, b = 0;
  for (let i = 0; i + 1 < reference.length; i++) {
    const p = reference[i], q = reference[i + 1];
    const length = p.distanceTo(q);
    if (i) {
      const ds = (length + spans[i - 1].length) / 2;
      s += ds;
      a += p.y * ds;
      b -= p.x * ds;
    }
    spans.push({ dx: q.x - p.x, dy: q.y - p.y, length, s, a, b });
  }
  for (const h of spans) {
    const u = h.s / s;
    h.turn = 1 - u;
    // For a pinned end the reaction acts through its centre and supplies
    // no end moment. Its terminal tangent is free to rotate.
    h.a -= pinned ? h.s * end.y : u * a;
    h.b -= pinned ? -h.s * end.x : u * b;
  }
  return (angle, target = end) => {
    const c = Math.cos(angle), d = Math.sin(angle);
    const origin = new Vector3(c * start.x - d * start.y, d * start.x + c * start.y, start.z);
    const points = [origin, ...spans.map(() => new Vector3())];
    // Newton solve for the two mode weights using the actual rotated
    // chords. No scaling or radial interpolation to close the spiral.
    let fx = 0, fy = 0;
    for (let pass = 0; pass < 16; pass++) {
      let xx = 0, xy = 0, yx = 0, yy = 0;
      let x = origin.x, y = origin.y;
      for (let i = 0; i < spans.length; i++) {
        const h = spans[i];
        const theta = angle * h.turn + fx * h.a + fy * h.b;
        const co = Math.cos(theta), si = Math.sin(theta);
        const dx = h.dx * co - h.dy * si, dy = h.dx * si + h.dy * co;
        x += dx;
        y += dy;
        points[i + 1].set(x, y, start.z);
        xx -= dy * h.a;
        xy -= dy * h.b;
        yx += dx * h.a;
        yy += dx * h.b;
      }
      const rx = target.x - x, ry = target.y - y;
      if (Math.hypot(rx, ry) < 1e-13) {
        points.at(-1).copy(target);
        return points;
      }
      const det = xx * yy - xy * yx;
      fx += (yy * rx - xy * ry) / det;
      fy += (xx * ry - yx * rx) / det;
    }
    throw new RangeError('Spiral flexure exceeded its designed stroke');
  };
}

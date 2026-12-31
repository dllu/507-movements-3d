import {decodeArray} from '../baked/mujoco-bake-format.js';

// Decode only the movement being viewed. All three players support arbitrary
// seeks, including a backward step through the instant of release.
export function ropeTrack({start, fps, width, track}) {
  const data = decodeArray(track);
  const last = data.length / width - 1;
  return {
    end: start + last / fps,
    sample(time) {
      const frame = Math.max(0, Math.min(last, (time-start)*fps));
      const i = Math.min(last-1, Math.floor(frame)), f = frame-i;
      const values = new Float64Array(width);
      for (let j = 0; j < width; ++j) {
        const index = i*width+j;
        values[j] = (1-f)*data[index] + f*data[index+width];
      }
      return values;
    },
  };
}

export function freeRopePoints(angles, anchor, length, fraction = 1) {
  const points = [anchor.clone()];
  const ds = length / angles.length;
  for (const angle of angles) {
    const point = points.at(-1).clone();
    point.x += ds * Math.sin(angle*fraction);
    point.y += ds * Math.cos(angle*fraction);
    points.push(point);
  }
  return points;
}

// The two pins and the amount paid out come from the mechanism at the exact
// requested time. Fit a uniform cubic through the recorded material nodes in
// coordinates along and normal to that chord. Scale only the transverse part
// to remove the small length error from compliant links and time interpolation.
export function hangingSpan(track, time, chord, length, segments) {
  const along = new Float64Array(segments+1), across = new Float64Array(segments+1);
  const excess = length-chord;
  if (excess < 1e-10) {
    for (let i = 0; i <= segments; ++i) along[i] = chord*i/segments;
    return {along, across};
  }
  const nodes = track.sample(time);
  const last = nodes.length / 2 + 1;
  function value(i, axis) {
    if (i === 0) return 0;
    if (i === last) return axis === 0 ? 1 : 0;
    return nodes[2*(i-1)+axis];
  }
  function cubic(i, f, axis) {
    const a = value(i,axis), b = value(i+1,axis);
    const m = i ? (b-value(i-1,axis))/2 : b-a;
    const n = i+1 < last ? (value(i+2,axis)-a)/2 : b-a;
    return a + f*(m + f*(3*(b-a)-2*m-n + f*(m+n-2*(b-a))));
  }
  for (let i = 1; i < segments; i++) {
    const u = i*last/segments, j = Math.floor(u);
    along[i] = chord * cubic(j, u-j, 0);
    across[i] = cubic(j, u-j, 1);
  }
  along[segments] = chord;
  // Newton solve for the square of the amplitude. The length is monotone
  // and concave in that variable, even through a change in bend direction.
  let scale2 = 0;
  for (let iteration = 0; iteration < 8; iteration++) {
    let distance = 0, derivative = 0;
    for (let i = 1; i <= segments; i++) {
      const a = along[i]-along[i-1], b = across[i]-across[i-1];
      const d = Math.sqrt(a*a+scale2*b*b);
      distance += d;
      derivative += b*b/(2*d);
    }
    if (Math.abs(length-distance) < 1e-11) break;
    scale2 += (length-distance)/derivative;
  }
  const scale = Math.sqrt(scale2);
  if (!Number.isFinite(scale)) throw Error('Missing or degenerate slack rope recording at '+time);
  for (let i = 1; i < segments; i++) across[i] *= scale;
  return {along, across};
}

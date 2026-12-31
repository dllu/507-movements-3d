// Keys store seconds, the three hinge angles, then their angular velocities.
// Cubic Hermite interpolation retains the speed on either side of a catch.
export function interpolateSpurStops(a, b, time) {
  const h = b[0] - a[0], u = (time - a[0]) / h;
  const q = [], v = [];
  for (let i = 1; i <= 3; i++) {
    const delta = b[i] - a[i], start = h * a[i+3], end = h * b[i+3];
    const c = 3 * delta - 2 * start - end, d = start + end - 2 * delta;
    q.push(a[i] + u * (start + u * (c + u * d)));
    v.push((start + u * (2 * c + u * 3 * d)) / h);
  }
  return {q, v};
}

export function spurStopState(motion, time) {
  const period = motion.at(-1)[0];
  const cycleIndex = Math.floor(time / period);
  const t = time - cycleIndex * period;
  let lo = 0, hi = motion.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (motion[mid][0] <= t) lo = mid;
    else hi = mid;
  }
  const {q, v} = interpolateSpurStops(motion[lo], motion[hi], t);
  return {
    cycleIndex, cyclePhase: t / period,
    wheelAngle: q[0], leftAngle: q[1], rightAngle: q[2],
    wheelAngularSpeed: v[0], leftAngularSpeed: v[1], rightAngularSpeed: v[2],
  };
}

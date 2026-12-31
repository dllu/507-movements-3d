// Fit one bending parameter to a prescribed centreline length. The endpoints
// bracket a continuous branch. Reusing the same bracket makes scrubbing
// deterministic even when the model jumps directly to full compression.
export function fitSpringLength(lengthAt, target, low, high) {
  const tolerance = target * 1e-10;
  let a = lengthAt(low) - target;
  let b = lengthAt(high) - target;
  if (Math.abs(a) <= tolerance) return low;
  if (Math.abs(b) <= tolerance) return high;
  if (a * b > 0) throw new RangeError('Spring length outside bending range');
  // Illinois method: reduce the weight of a repeatedly retained endpoint.
  let previous = 0;
  for (let step = 0; step < 48; step++) {
    const x = low + (high - low) * a / (a - b);
    const error = lengthAt(x) - target;
    if (Math.abs(error) <= tolerance) return x;
    if (a * error < 0) {
      high = x;
      b = error;
      if (previous === 1) a /= 2;
      previous = 1;
    } else {
      low = x;
      a = error;
      if (previous === -1) b /= 2;
      previous = -1;
    }
  }
  throw new RangeError('Spring length did not converge');
}

export function springPolylineLength(points) {
  let length = 0;
  for (let i = 1; i < points.length; i++) length += points[i].distanceTo(points[i - 1]);
  return length;
}

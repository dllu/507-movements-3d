// The ankle follows a material point on the first board, then catches up
// with the next board for the same foot (two pitches ahead). Blend moving
// targets, not fixed key poses. Both the blend and the extra clearance
// vanish through second derivative at the ends of the swing.
function swingPath(t, rate, from, to, speedFrom, speedTo, a, b, c, d) {
  const u = 1 - t;
  const blend = t ** 3 * (10 - 15 * t + 6 * t * t);
  const blendSlope = 30 * t ** 2 * u ** 2;
  const window = 64 * (t * u) ** 3;
  const windowSlope = 192 * (t * u) ** 2 * (1 - 2 * t);
  const bezier = u ** 3 * a + 3 * t * u ** 2 * b + 3 * u * t ** 2 * c + t ** 3 * d;
  const slope = 3 * (u ** 2 * (b - a) + 2 * u * t * (c - b) + t ** 2 * (d - c));
  return [
    from + (to - from) * blend + window * bezier,
    speedFrom + (speedTo - speedFrom) * blend
      + rate * ((to - from) * blendSlope + windowSlope * bezier + window * slope),
  ];
}

export function treadmillLegState(time, index, geometry) {
  const { treadPitch, treadRadius, treadCount, wheelStartAngle, wheelPeriod,
    upperLength, lowerLength, touchdownAngle, stanceFraction, footRadial,
    boardTilt, hipHalfSpacing } = geometry;
  const speed = 2 * Math.PI / wheelPeriod;
  const cycle = 2 * treadPitch;
  const stride = (speed * time + touchdownAngle - wheelStartAngle - treadPitch)
    / cycle + index / 2;
  const progress = stride - Math.floor(stride);
  const phase = stride * 2 * Math.PI;
  const phaseRate = speed / cycle;
  const angle = touchdownAngle - cycle * progress;
  const planted = progress <= stanceFraction;
  // .0525 board half-thickness + .10 sole thickness + .0005 clearance.
  const point = (a) => {
    const b = a + boardTilt;
    return [treadRadius * Math.cos(a) + footRadial * Math.cos(b) - 0.153 * Math.sin(b),
      treadRadius * Math.sin(a) + footRadial * Math.sin(b) + 0.153 * Math.cos(b)];
  };
  let [ankleX, ankleY] = point(angle);
  let velocityX = speed * ankleY, velocityY = -speed * ankleX;
  let soleAngle = angle + boardTilt;
  if (!planted) {
    const t = (progress - stanceFraction) / (1 - stanceFraction);
    const rate = phaseRate / (1 - stanceFraction);
    const [x, y] = point(angle + cycle);
    // Controls fitted to the 14-board wheel, minimizing joint acceleration
    // while clearing the intervening lip with the full shoe (p113).
    [ankleX, velocityX] = swingPath(t, rate, ankleX, x, velocityX, speed * y,
      1.458, -0.438, 0.415, 0.716);
    [ankleY, velocityY] = swingPath(t, rate, ankleY, y, velocityY, -speed * x,
      1.025, -0.207, 0.739, 0.500);
    [soleAngle] = swingPath(t, rate, soleAngle, soleAngle + cycle, -speed, -speed,
      0.524, 0.379, -0.165, -0.186);
  }
  // Transfer weight onto each supporting side once per stride. Rise over
  // each planted foot and soften the landing twice per stride. The two
  // hips share that translation, with opposite small yaw and roll offsets.
  const side = index === 0 ? 1 : -1;
  const s = Math.sin(phase), c = Math.cos(phase), omega = 2 * Math.PI * phaseRate;
  const s2 = Math.sin(2 * phase), c2 = Math.cos(2 * phase);
  const hipX = geometry.hipX - 0.026 * s2 + 0.013 * c;
  const hipY = geometry.hipY + 0.032 * (1 - c2) - 0.054 * s2 - 0.003 * c;
  const ankleZ = side * hipHalfSpacing;
  const hipZ = ankleZ + side * 0.07 * s;
  const dx = ankleX - hipX, dy = ankleY - hipY, dz = ankleZ - hipZ;
  const vx = velocityX + omega * (0.052 * c2 + 0.013 * s);
  const vy = velocityY - omega * (0.064 * s2 - 0.108 * c2 + 0.003 * s);
  const vz = -side * 0.07 * omega * c;
  // Solve in the tilted plane through the hip and the ankle, keeping
  // ankles in their own lanes on the drum even during the weight shift.
  const lateralAngle = Math.atan2(-dz, -dy);
  const down = Math.hypot(dy, dz);
  const downRate = (dy * vy + dz * vz) / down;
  const distanceSquared = dx * dx + down * down;
  const cosine = (distanceSquared - upperLength ** 2 - lowerLength ** 2)
    / (2 * upperLength * lowerLength);
  if (Math.abs(cosine) >= 1) throw new Error('Treadmill foot exceeds leg reach');
  const lowerAngle = Math.acos(cosine);
  const lowerAngularSpeed = -(dx * vx + down * downRate)
    / (upperLength * lowerLength * Math.sqrt(1 - cosine ** 2));
  const upperAngle = Math.atan2(dx, down)
    - Math.atan2(lowerLength * Math.sin(lowerAngle), upperLength + lowerLength * cosine);
  const upperAngularSpeed = (down * vx - dx * downRate) / distanceSquared
    - lowerLength * (upperLength * cosine + lowerLength) / distanceSquared * lowerAngularSpeed;
  const wheelAngle = wheelStartAngle - speed * time;
  const treadIndex = ((Math.round((angle - wheelAngle) / treadPitch) % treadCount) + treadCount) % treadCount;
  return { index, phase, progress, planted, treadIndex, hipX, hipY, hipZ,
    soleAngle, ankleX, ankleY, ankleZ, lateralAngle, upperAngle, lowerAngle,
    upperAngularSpeed, lowerAngularSpeed };
}

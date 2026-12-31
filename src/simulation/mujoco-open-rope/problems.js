import { makeOpenRope } from './physics.js';
import { makePumpCatchPlayback } from '../pump-catch-motion.js';
import profile from '../../data/pump-catch-profile.js';

// All displacements are in the corresponding engraving's model units.
export function liftRope(mujoco, {length, radius, eyeHeight}, options) {
  return makeOpenRope(mujoco, {
    count: 20, length, radius: radius + .006, start: 0,
    pins: () => ({0:[0, 0]}), end: [0, length],
    // A slight sideways velocity at arrest breaks the symmetry of the
    // unstable upright equilibrium. There is no horizontal drive after that.
    velocity: u => [1.6 * u, 0],
    gravity: 17, drag: 1.35, rigidity: .45, relaxation: .009,
    obstacles: `<geom type="plane" pos="0 ${-eyeHeight} 0" size="2 1 .1" euler="-90 0 0"/>`,
    ...options,
  });
}

export function pumpRope(mujoco, {radius, ropeRadius, ropeLength, floor, bottom}, options) {
  const motion = makePumpCatchPlayback(profile);
  const count = 40, length = ropeLength - .85 - .2, ds = length / count;
  const y = .2 - ropeLength;
  const pins = t => {
    // Profile time runs twice as fast as the display clock. After unwinding,
    // the wheel clamp feeds a straight lead into the unsupported span.
    const {wheelAngle, pumpHeight} = motion.sample(t / 2);
    const top = -.85 - radius * Math.sin(Math.max(0, wheelAngle));
    const low = y + Math.min(0, pumpHeight);
    return {0:[0, top], 1:[0, top-ds], [count-1]:[0, low+ds], [count]:[0, low]};
  };
  const walls = [-1,1].map(side =>
    `<geom type="box" pos="${side * .825} ${(floor+bottom)/2} 0" size=".5 ${(floor-bottom)/2} .2"/>`).join('');
  return makeOpenRope(mujoco, {
    count, length, radius: ropeRadius+.014, start: 6.518, pins, end: [0,y],
    // The moving run reaches the lower stop at about 0.74 units/s. Allow
    // a small transverse component from imperfect alignment of the guide.
    velocity: u => [.06 * Math.sin(Math.PI * u), -.74],
    gravity: 5, drag: 1.4, rigidity: .68, relaxation: .01,
    obstacles: walls, ...options,
  });
}

export function bellRope(mujoco, {stateAtTime, geometry}, options) {
  const count = 18, start = geometry.releaseTime;
  const pins = time => {
    const {tailTip, gripPosition} = stateAtTime(time);
    return {0:[tailTip.x,tailTip.y], [count]:[gripPosition.x,gripPosition.y]};
  };
  return makeOpenRope(mujoco, {
    count, length: geometry.pullCordLength, radius: .035,
    start, pins, end: pins(start)[count],
    gravity: 12, drag: 3.4, rigidity: .043, relaxation: .009,
    ...options,
  });
}

// Below the grip the cord is a free cantilever with a small exit angle at
// the little finger. The hand's acceleration excites it, including at impact.
export function bellTail(mujoco, {stateAtTime, geometry}, options) {
  const count = 9, start = -geometry.cycleDuration, length = geometry.tailLength;
  const dx = Math.sin(.18)*length, dy = -Math.cos(.18)*length;
  const pins = t => {
    const y = stateAtTime(t).handPosition.y;
    return {0:[0,y], 1:[dx/count,y+dy/count]};
  };
  return makeOpenRope(mujoco, {
    count, length, radius:.035, start, pins, end:[dx,pins(start)[0][1]+dy],
    gravity:12, drag:3.4, rigidity:.065, relaxation:.009, ...options,
  });
}

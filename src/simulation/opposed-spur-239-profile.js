import * as THREE from 'three';
import { involuteSpurOutline } from './smooth-extrusion.js';

const polar = (r, a) => new THREE.Vector2(r * Math.cos(a), r * Math.sin(a));
const origin = new THREE.Vector2();

// Share the very same flank vertices between the wheel, the mating
// surfaces of the stops and the offline rigid-body contact model.
export function spurStopProfile239() {
  const toothCount = 18, toothPitch = Math.PI * 2 / toothCount;
  const gearPitchRadius = 2.46, gearRootRadius = 2.06, gearOuterRadius = 2.65;
  const pressureAngle = THREE.MathUtils.degToRad(20);
  const gearMountPhase = THREE.MathUtils.degToRad(46);
  const flankSamples = 20, rootSamples = 5, tipSamples = 10;
  const outline = involuteSpurOutline({
    teeth: toothCount, pitchRadius: gearPitchRadius, rootRadius: gearRootRadius,
    outerRadius: gearOuterRadius, pressureAngle, flankSamples, rootSamples, tipSamples,
  });
  // Skip the first half of a root arc. The tooth starts and ends at
  // the root, with one base-circle point on each flank.
  const first = rootSamples;
  const tooth = outline.slice(first, first + 2 * flankSamples + tipSamples + 3);
  const flank = tooth.slice(1, flankSamples + 2);
  const sourceScale = 0.016;
  const fromScan = (x, y) => new THREE.Vector2((x - 222) * sourceScale, (363 - y) * sourceScale);
  const leftPivot = fromScan(25, 284), rightPivot = fromScan(496, 253);
  const stops = {
    left: { pivot: leftPivot, gap: 2, lift: 0.255, blockingDirection: 'counterclockwise' },
    right: { pivot: rightPivot, gap: 0, lift: -0.252, blockingDirection: 'clockwise' },
  };

  function stopDesign(side) {
    const left = side === 'left', s = stops[side], pivot = s.pivot;
    const center = gearMountPhase + (s.gap + 0.5) * toothPitch;
    // The left pivot swings the point across the opening as it falls.
    // Offset that lead toward the flank to clear the approaching tip.
    const point = polar(gearRootRadius + 0.07, center - (left ? 0.046 : 0));
    // Each section spans the space from the clockwise to the CCW flank.
    // Leave a tiny running fit on the back and ease both edges near the
    // mouth. Below the pitch circle they converge to a short pointed lead.
    const sections = [[-1, 1].map(sign => polar(point.length(), point.angle() + sign * 0.004))];
    const loadSide = left ? -1 : 1, backClearance = left ? 0.008 : 0.004;
    for (const p of flank.slice(flankSamples / 2)) {
      const r = p.length(), halfGap = toothPitch / 2 + Math.atan2(p.y, p.x);
      sections.push([-1, 1].map(sign => {
        const relief = 0.75 * (r - 2.51) ** 2 + (sign === loadSide ? 0 : backClearance);
        return polar(r, center + sign * (halfGap - relief / r));
      }));
    }
    // The two outer contours follow the visible ink either side of the
    // pivot and finish on the working head above the addendum circle.
    const front = sections.at(-1)[left ? 0 : 1], back = sections.at(-1)[left ? 1 : 0];
    const top = left ? fromScan(224, 165) : fromScan(303, 195);
    const shoulder = left ? fromScan(169, 199) : fromScan(346, 230);
    const axis = left ? new THREE.Vector2(0.77, 0.64) : new THREE.Vector2(-0.98, 0.2);
    const a = axis.angle(), sign = left ? 1 : -1, boss = 0.30;
    const cap = Array.from({length: 33}, (_, i) =>
      polar(boss, a + sign * Math.PI * (1.5 - i / 32)).add(pivot));
    const upper = new THREE.CubicBezierCurve(cap.at(-1), cap.at(-1).clone().add(axis),
      left ? fromScan(142, 157) : fromScan(362, 204), top).getPoints(32);
    const lower = new THREE.CubicBezierCurve(shoulder, left ? fromScan(117, 222) : fromScan(400, 241),
      cap[0].clone().add(axis), cap[0]).getPoints(32);
    const sides = sections.slice(0, -1);
    const outline = [...upper, front, ...sides.map(row => row[left ? 0 : 1]).reverse(),
      ...sides.map(row => row[left ? 1 : 0]), back, ...lower, ...cap.slice(1, -1)];
    if (THREE.ShapeUtils.area(outline) < 0) outline.reverse();
    return { outline, pivot, sections, center, point, upper, lower, front, back };
  }
  const designs = { left: stopDesign('left'), right: stopDesign('right') };
  return {
    toothCount, toothPitch, gearPitchRadius, gearRootRadius, gearOuterRadius, gearDepth: 0.42, stopDepth: 0.34,
    pressureAngle, gearMountPhase, tooth, sourceScale, leftPivot, rightPivot, stops, designs,
    outline: outline.map(p => p.clone().rotateAround(origin, gearMountPhase)),
  };
}

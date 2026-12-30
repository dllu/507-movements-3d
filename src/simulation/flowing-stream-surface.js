import { Vector2 } from 'three';
import { streakTextures } from './water-stream.js';

// Advect highlights over the existing river or channel boundary. A second
// mesh inside a transparent pool reads as a submerged pipe from the side.
export function flowingStreamSurface({
  body, start, end, halfWidth, speed, cyclePeriod, streakLength = 2.4, streakAcross = null,
}) {
  const axis = new Vector2(end.x - start.x, end.z - start.z).normalize();
  const tiles = Math.max(1, Math.round(speed * cyclePeriod / streakLength));
  body.userData.waterCurrent = {
    axis, map: streakTextures().map, travel: { value: 0 },
    across: (streakAcross ?? Math.max(2, Math.round(2.4 * halfWidth))) / (2 * halfWidth),
    rate: tiles / cyclePeriod,
    length: speed * cyclePeriod / tiles,
  };
}

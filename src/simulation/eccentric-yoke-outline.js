import {poly, polygonClipping as clip} from './finite-plate-geometry.js';

// The stems and the yoke are one casting. Blend the two stem edges into
// the straight land on the casting with quarter circles. Intersect a little
// way inside the land to avoid a zero-width Boolean seam.
export function addYokeStems(body, {axis, roots, tips, halfWidth, fillet}) {
  const stems = roots.map((root, i) => {
    const sign = Math.sign(root);
    const side = [[root - sign * .02, halfWidth + fillet]];
    for (let j = 0; j <= 48; j++) {
      const a = j * Math.PI / 96;
      side.push([root + sign * fillet * (1 - Math.cos(a)), halfWidth + fillet * (1 - Math.sin(a))]);
    }
    side.push([tips[i], halfWidth]);
    const points = side.concat(side.slice().reverse().map(([along, across]) => [along, -across]));
    return poly(axis === 'x' ? points : points.map(([x, y]) => [y, x]));
  });
  return clip.union(body, ...stems);
}

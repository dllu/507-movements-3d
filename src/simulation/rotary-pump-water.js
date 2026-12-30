import { circle, poly, polygonClipping as clip } from './finite-plate-geometry.js';
import { stackedFluidGeometry } from './stacked-fluid-volume.js';
import { mergePassageParts } from './finite-fluid-passages.js';

// 455–456. The casing has square ports only through the middle of its
// thickness. Fill those ports right up to the two round pipes, with a
// shoulder over the four corners and no face across either pipe bore.
export function portedPumpWater({chamber, ported, depth, half, sides, inlet, outlet, pocketRadius}) {
  const water = stackedFluidGeometry([
    {region: chamber, y0: -depth, y1: -half},
    {region: ported, y0: -half, y1: half},
    {region: chamber, y0: half, y1: depth},
  ]).rotateX(-Math.PI / 2);
  const square = poly([[-half, -half], [half, -half], [half, half], [-half, half]]);
  const shoulder = ({seat, radius}) => {
    const corners = clip.difference(square, poly(circle([0, 0], radius, sides)));
    return stackedFluidGeometry([], {caps: [{region: corners, y: seat, up: true}]});
  };
  // 455 alone has water in moving pockets which open into the annulus.
  const p = water.attributes.position, indices = [];
  const ux = Math.cos(outlet.angle), uy = Math.sin(outlet.angle);
  for (let i = 0; i < p.count; i += 3) {
    let drum = !!pocketRadius, inletFace = true, outletFace = true;
    for (let j = i; j < i + 3; j++) {
      const x = p.getX(j), y = p.getY(j);
      drum &&= Math.abs(Math.hypot(x, y) - pocketRadius) < .002;
      inletFace &&= Math.abs(y + inlet.seat) < 1e-5;
      outletFace &&= Math.abs(x * ux + y * uy - outlet.seat) < 1e-5;
    }
    if (!drum && !inletFace && !outletFace) indices.push(i, i + 1, i + 2);
  }
  return mergePassageParts([
    water.setIndex(indices),
    shoulder(inlet).rotateZ(Math.PI).translate(inlet.x, 0, 0),
    shoulder(outlet).rotateZ(outlet.angle - Math.PI / 2),
  ]);
}

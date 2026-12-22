import * as THREE from 'three';
import { smoothShadeExtrusion } from './smooth-extrusion.js';

// One flat strap, bent across the rim and bored through both cheeks. A
// double-ended block shares one pair of eyes between the upper and lower
// bends. On 018 the same cheeks continue down to the second fixed axle.
export function hoistStirrupGeometry({ cheekZ, pinRadius, top, bottom, upperEyeZ, secondAxle }) {
  const halfWidth = 0.038, halfDepth = 0.0275;
  const eye = pinRadius * 1.5, neck = eye * 1.65, bend = 0.065;
  const holes = [[0, 0]];
  if (secondAxle) holes.push(secondAxle);

  // Front elevation. Tangent flares lead into the round stock around each
  // pin. A plain end wraps underneath the pin in a true semicircle.
  const cheek = new THREE.Shape();
  cheek.moveTo(eye, 0);
  function end(sign, open, [cx, cy]) {
    const r = sign * eye, w = sign * halfWidth;
    if (open) {
      cheek.bezierCurveTo(cx + r, cy + 0.85 * r, cx + w, cy + 0.78 * r, cx + w, cy + sign * neck);
      cheek.lineTo(cx - w, cy + sign * neck);
      cheek.bezierCurveTo(cx - w, cy + 0.78 * r, cx - r, cy + 0.85 * r, cx - r, cy);
    } else {
      const angle = sign > 0 ? 0 : Math.PI;
      cheek.absarc(cx, cy, eye, angle, angle + Math.PI, false);
    }
  }
  end(1, top, holes[0]);
  if (secondAxle) {
    const [x, y] = secondAxle;
    cheek.bezierCurveTo(-eye, -0.85 * eye, -halfWidth, -0.78 * eye, -halfWidth, -neck);
    cheek.lineTo(x - halfWidth, y + neck);
    cheek.bezierCurveTo(x - halfWidth, y + 0.78 * eye, x - eye, y + 0.85 * eye, x - eye, y);
    end(-1, false, secondAxle);
    cheek.bezierCurveTo(x + eye, y + 0.85 * eye, x + halfWidth, y + 0.78 * eye, x + halfWidth, y + neck);
    cheek.lineTo(halfWidth, -neck);
    cheek.bezierCurveTo(halfWidth, -0.78 * eye, eye, -0.85 * eye, eye, 0);
  } else end(-1, bottom, holes[0]);
  for (const [x, y] of holes) {
    const bore = new THREE.Path();
    bore.absarc(x, y, pinRadius + 0.003, 0, 2 * Math.PI, true);
    cheek.holes.push(bore);
  }

  // Side elevation. The two concentric arcs at each bend keep the stock
  // thickness through the corners. 017's carrier eye must lie in the other
  // rope plane. The cheek flares out in two tangent bends to support it.
  function crown(shoulder, eyeZ) {
    const shape = new THREE.Shape();
    const heel = shoulder - bend;
    const front = cheekZ - bend;
    const back = Math.min(-front, eyeZ - halfDepth);
    const spread = -front - back;
    const arc = (x, y, r, a, b) => shape.absarc(x, y, r, a, b, a > b);
    const halfPi = Math.PI / 2;
    shape.moveTo(-cheekZ - halfDepth, neck);
    function offset(side) {
      if (spread <= 0) {
        shape.lineTo(-cheekZ - side, side > 0 ? heel : neck);
        return;
      }
      const rise = heel - neck;
      const a = 2 * Math.atan2(spread, rise);
      const r = (rise ** 2 + spread ** 2) / (4 * spread);
      if (side > 0) {
        arc(-cheekZ - r, neck, r - side, 0, a);
        arc(back - bend + r, heel, r + side, a + Math.PI, Math.PI);
      } else {
        arc(back - bend + r, heel, r + side, Math.PI, a + Math.PI);
        arc(-cheekZ - r, neck, r - side, a, 0);
      }
    }
    offset(halfDepth);
    arc(back, heel, bend + halfDepth, Math.PI, halfPi);
    arc(front, heel, bend + halfDepth, halfPi, 0);
    shape.lineTo(cheekZ + halfDepth, neck);
    shape.lineTo(cheekZ - halfDepth, neck);
    arc(front, heel, bend - halfDepth, 0, halfPi);
    arc(back, heel, bend - halfDepth, halfPi, Math.PI);
    offset(-halfDepth);
    return shape;
  }

  // Drop the mating rectangles before welding. The four corners at each
  // section are shared, leaving neither internal caps nor coincident faces.
  const positions = [];
  function join(shape, depth, z, rotation = 0) {
    const part = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 32 });
    part.translate(0, 0, z);
    if (rotation) part.rotateY(-Math.PI / 2).rotateZ(rotation === 1 ? 0 : Math.PI);
    const p = part.attributes.position;
    for (let i = 0; i < p.count; i += 3) {
      const y = p.getY(i);
      if ((top && y === Math.fround(neck) || bottom && y === Math.fround(-neck))
        && y === p.getY(i + 1) && y === p.getY(i + 2)) continue;
      for (let j = i; j < i + 3; j += 1) positions.push(p.getX(j), p.getY(j), p.getZ(j));
    }
    part.dispose();
  }
  for (const sign of [-1, 1]) join(cheek, halfDepth * 2, sign * cheekZ - halfDepth);
  if (top) join(crown(top, upperEyeZ ?? 0), halfWidth * 2, -halfWidth, 1);
  if (bottom) join(crown(bottom, 0), halfWidth * 2, -halfWidth, -1);
  const raw = new THREE.BufferGeometry();
  raw.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const geometry = smoothShadeExtrusion(raw);
  raw.dispose();
  return geometry;
}

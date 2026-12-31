// Counterclockwise outline formed by circular lands and their common
// tangents. A negative radius denotes the inside of a fillet. This keeps a
// pivot, contact pad or roller exactly concentric with its own rounded end.
export function tangentNormal([ax, ay, ar], [bx, by, br]) {
  const distance = Math.hypot(bx - ax, by - ay);
  if (!(distance > Math.abs(ar - br))) throw new RangeError('No common tangent');
  return Math.atan2(by - ay, bx - ax) - Math.acos((ar - br) / distance);
}

export function tangentArcs(circles, resolution = 96) {
  let normal = tangentNormal(circles.at(-1), circles[0]);
  return circles.map(([x, y, radius], i) => {
    const points = [];
    const next = tangentNormal(circles[i], circles[(i + 1) % circles.length]);
    let sweep = next - normal;
    const turn = Math.sign(radius) * 2 * Math.PI;
    if (sweep * radius < 0) sweep += turn;
    if (Math.abs(sweep) > 2 * Math.PI) sweep -= turn;
    const steps = Math.max(1, Math.ceil(Math.abs(sweep) * resolution / (2 * Math.PI)));
    for (let k = 0; k <= steps; k++) {
      const angle = normal + sweep * k / steps;
      points.push([x + radius * Math.cos(angle), y + radius * Math.sin(angle)]);
    }
    normal = next;
    return points;
  });
}

export function tangentProfile(circles, resolution) {
  return tangentArcs(circles, resolution).flat();
}

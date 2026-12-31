// A flat leaf clamped up to 'start', with its last run from 'end' carried
// by a turning part or a vertically sliding contact. Use the stations of
// the extruded outline. Rotate each centreline interval without changing its length,
// then carry the two edges with the local tangent. The prescribed end
// rotation leaves two constraints (x,y), solved by two smooth corrections
// to the tangent field that vanish at both ends of the flexing run.
export function rotatingLeaf(rest, start, end, pivot) {
  const line = rest.map((p) => p.clone());
  const target = rest[end].clone();
  const turns = new Float64Array(rest.length);
  const segments = [];
  for (let i = start + 1; i <= end; i += 1) {
    const t = (i - start - 0.5) / (end - start);
    segments.push({
      i, dx: rest[i].x - rest[i - 1].x, dy: rest[i].y - rest[i - 1].y,
      blend: t * t * (3 - 2 * t), f: Math.sin(Math.PI * t), g: Math.sin(2 * Math.PI * t),
    });
  }
  let lastAngle, lastDy;
  function update(angle, dy = 0) {
    if (angle === lastAngle && dy === lastDy) return line;
    lastAngle = angle;
    lastDy = dy;
    target.copy(rest[end]).rotateAround(pivot, angle).y += dy;
    let a = 0, b = 0;
    for (let k = 0; k < 12; k += 1) {
      let xa = 0, xb = 0, ya = 0, yb = 0;
      for (const { i, dx, dy, blend, f, g } of segments) {
        const turn = angle * blend + a * f + b * g;
        const c = Math.cos(turn), s = Math.sin(turn);
        const x = c * dx - s * dy, y = s * dx + c * dy;
        line[i].set(line[i - 1].x + x, line[i - 1].y + y);
        turns[i] = turn;
        // Derivative of a rotated interval is its perpendicular.
        xa -= y * f;
        xb -= y * g;
        ya += x * f;
        yb += x * g;
      }
      const ex = target.x - line[end].x, ey = target.y - line[end].y;
      if (Math.hypot(ex, ey) < 1e-10) break;
      const det = xa * yb - xb * ya;
      const da = (ex * yb - ey * xb) / det, db = (ey * xa - ex * ya) / det;
      const step = Math.min(1, 0.2 / Math.max(Math.abs(da), Math.abs(db)));
      a += step * da;
      b += step * db;
    }
    for (let i = start + 1; i < end; i += 1) turns[i] = (turns[i] + turns[i + 1]) / 2;
    for (let i = end; i < line.length; i += 1) {
      line[i].copy(rest[i]).rotateAround(pivot, angle).y += dy;
      turns[i] = angle;
    }
    return line;
  }
  return { line, turns, update };
}

// A folded leaf may pass back over its own rigid stock. Limit the search
// to the strip width in that case so distant stock vertices stay fixed.
export function bentPlateLeaf(geometry, rest, start, end, pivot, maxOffset = Infinity) {
  const positions = geometry.attributes.position;
  const original = positions.array.slice();
  const station = new Uint16Array(positions.count);
  for (let i = 0; i < station.length; i += 1) {
    let nearest = maxOffset * maxOffset;
    for (let j = 0; j < rest.length; j += 1) {
      const r2 = (original[3 * i] - rest[j].x) ** 2 + (original[3 * i + 1] - rest[j].y) ** 2;
      if (r2 < nearest) {
        nearest = r2;
        station[i] = j;
      }
    }
  }
  const { line, turns, update: bend } = rotatingLeaf(rest, start, end, pivot);
  function update(angle, dy = 0) {
    bend(angle, dy);
    for (let i = 0; i < station.length; i += 1) {
      const j = station[i];
      if (j <= start) continue;
      const c = Math.cos(turns[j]), s = Math.sin(turns[j]);
      const x = original[3 * i] - rest[j].x, y = original[3 * i + 1] - rest[j].y;
      positions.setXY(i, line[j].x + x * c - y * s, line[j].y + y * c + x * s);
    }
    positions.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
  }
  return { line, update };
}

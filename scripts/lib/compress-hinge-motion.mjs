import { interpolateHinges } from '../../src/simulation/hinge-motion.js';

// Refine near impacts until every native tick agrees within 10 microradians.
export function compressHinges(rows) {
  const keys = [rows[0]];
  function fit(lo, hi) {
    let error = 1e-5, split;
    for (let i = lo + 1; i < hi; i++) {
      const {q} = interpolateHinges(rows[lo], rows[hi], rows[i][0]);
      for (let j = 0; j < q.length; j++) {
        const e = Math.abs(q[j] - rows[i][j+1]);
        if (e > error) { error = e; split = i; }
      }
    }
    if (split === undefined) keys.push(rows[hi]);
    else { fit(lo, split); fit(split, hi); }
  }
  fit(0, rows.length - 1);
  return keys.map(row => row.map(x => +x.toFixed(9)));
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {nativePlateContours, signedArea} from '../scripts/lib/weighted-clutch-native-contours.mjs';
import {makeEccentricYokeGeometry} from '../src/simulation/mujoco-eccentric-yoke/geometry.js';
import {makeTriangularEccentricGeometry} from '../src/simulation/mujoco-triangular-eccentric/geometry.js';
import {makeThreeWiperGeometry} from '../src/simulation/mujoco-three-wiper/geometry.js';
import {disposeObject3D} from '../src/simulation/dispose-model.js';

for (const [id, make, axis] of [[90, makeEccentricYokeGeometry, 0],
  [91, makeTriangularEccentricGeometry, 1], [128, makeThreeWiperGeometry, 0]]) {
  test(`${id} has one bored plate with integral stems and a symmetric exterior across the slide axis`, () => {
    const {root} = make();
    try {
      const {parts, blocks, geometry} = root.userData;
      const frame = id === 128 ? blocks.frame : blocks.yoke;
      const plate = id === 128 ? parts[0] : parts.yoke;
      assert.deepEqual(frame.children.filter(p => !p.name.startsWith('liner')), [plate]);
      const rings = nativePlateContours(plate.geometry).sort((a,b) => signedArea(b) - signedArea(a));
      assert.equal(rings.length, 2);
      const [outer] = rings;
      const key = (x,y) => [x,y].map(v => Math.round(v * 1e5)).join(',');
      const points = new Set(outer.map(([x,y]) => key(x,y)));
      for (const [x,y] of outer) {
        assert.ok(points.has(axis ? key(-x,y) : key(x,-y)), 'mirror vertex');
        if (id === 91) assert.ok(points.has(key(x,-y)), 'matching top and bottom');
      }
      const tips = id === 128 ? [-2.51, 2.62] : geometry.rodTips;
      for (const tip of tips) {
        const end = outer.filter(p => Math.abs(p[axis] - tip) < 1e-6);
        assert.equal(end.length, 2, 'straight stem end');
        assert.ok(Math.abs(Math.abs(end[0][1-axis]) - (id === 128 ? .21 : geometry.rodRadius)) < 1e-6);
      }
    } finally { disposeObject3D(root); }
  });
}

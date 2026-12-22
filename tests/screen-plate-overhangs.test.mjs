import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {screenPlateOverhangs} from '../scripts/screen-plate-overhangs.mjs';

test('plate overhangs use the part frame, the open bore and relative motion on both faces', () => {
  const root = new THREE.Group();
  root.rotation.set(1.1, .7, .35);
  const shape = new THREE.Shape();
  shape.absarc(0, 0, 2, 0, Math.PI * 2);
  const hole = new THREE.Path();
  hole.absarc(0, 0, .6, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const plate = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, {depth: .2, bevelEnabled: false}));
  plate.name = 'annulus';
  root.add(plate);
  function add(name, x, z) {
    const part = new THREE.Mesh(new THREE.BoxGeometry(.4, .2, .2));
    part.position.set(x, 0, z);
    part.name = name;
    root.add(part);
    return part;
  }
  add('rear patch', -2, -.1);
  add('front lip', .6, .3);
  add('wholly inside the bore', 0, -.1);
  add('backed by the whole face', 1, -.1);
  add('detached', 2, -.5);
  const moving = add('sliding past the rim', 2, -.1);
  const hidden = add('hidden', 2, .3);
  hidden.visible = false;
  const {hits} = screenPlateOverhangs({root, update(t) {
    root.rotation.x = t;
    moving.position.x = 2 + t;
  }});
  assert.deepEqual(hits.map(p => [p.plate, p.attachment, p.side]),
    [['annulus', 'rear patch', '-'], ['annulus', 'front lip', '+']]);
  for (const hit of hits) assert.ok(Math.abs(hit.percentOutside - 50) <= 2);
});

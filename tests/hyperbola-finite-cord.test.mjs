import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import {createAuthoredHyperbolaDrawingMovement} from '../src/simulation/authored-hyperbola-drawing.js';
import {hyperbolaCordPath} from '../src/simulation/hyperbola-finite-cord.js';
import {solidSurface,surfacePoints} from './helpers/solid-surface.mjs';
import {disposeObject3D} from '../src/simulation/dispose-model.js';
const catalog=JSON.parse(fs.readFileSync('src/data/movements.json')).movements;
const create=()=>createAuthoredHyperbolaDrawingMovement(catalog[404]);
function segmentGap(a, b, c, d) {
  const first = new THREE.Line3(a, b), second = new THREE.Line3(c, d);
  const u = first.delta(new THREE.Vector3()), v = second.delta(new THREE.Vector3());
  const w = a.clone().sub(c);
  const cross = u.dot(v), det = u.lengthSq() * v.lengthSq() - cross ** 2;
  if (det > 1e-14) {
    const s = (cross * v.dot(w) - v.lengthSq() * u.dot(w)) / det;
    const t = (u.lengthSq() * v.dot(w) - cross * u.dot(w)) / det;
    if (s >= 0 && s <= 1 && t >= 0 && t <= 1) {
      return first.at(s, new THREE.Vector3()).distanceTo(second.at(t, new THREE.Vector3()));
    }
  }
  const gap = (p, line) => p.distanceTo(line.closestPointToPoint(p, true, new THREE.Vector3()));
  return Math.min(gap(a, second), gap(b, second), gap(c, first), gap(d, first));
}

test('405 two finite wraps pay out one inextensible cord through both vertex crossings', () => {
  const model = create(), data = model.root.userData;
  let previous, gap = Infinity, error = 0;
  try {
    for (let i = 0; i <= 2048; i++) {
      const state = data.stateAtTime(8 * i / 2048);
      const p = hyperbolaCordPath(state);
      const total = Math.hypot(p.pinPitch * p.pinSweep, p.start.z - p.knot.z)
        + p.start.distanceTo(p.entry) + Math.hypot(p.radius * p.sweep, p.z2 - p.z1)
        + p.exit.distanceTo(p.end);
      assert.ok(Math.abs(total - data.finiteCord.fixedLength) < 3e-14, 'fixed 3D length');
      assert.ok(p.knot.distanceTo(data.finiteCord.knot) < 1e-12, 'fixed knot');
      for (const leg of [p.first, p.second]) {
        const direction = leg.end.clone().sub(leg.start).normalize();
        assert.ok(Math.abs(direction.dot(leg.normal)) < 1e-12);
      }
      for (const [a, b, direction] of [[p.start, p.entry, p.angle], [p.exit, p.end, state.ruleAngle]]) {
        const tangent = new THREE.Vector3(Math.sin(direction), -Math.cos(direction),
          (p.end.z - p.knot.z) / p.planarLength).normalize();
        assert.ok(b.clone().sub(a).normalize().distanceTo(tangent) < 1e-12, 'spatial tangent');
      }
      for (const [point, center, radius] of [
        [p.start, state.lowerFocus, p.pinPitch], [p.entry, p.pencilPoint, p.radius],
        [p.exit, p.pencilPoint, p.radius],
      ]) {
        assert.ok(Math.abs(Math.hypot(point.x - center.x, point.y - center.y) - radius) < 1e-13);
      }
      for (const sweep of [p.sweep, p.pinSweep]) assert.ok(sweep < 0 && sweep > -2 * Math.PI);
      assert.ok(p.knot.z < p.start.z && p.start.z < p.z1 && p.z1 < p.z2 && p.z2 < p.end.z);
      gap = Math.min(gap, segmentGap(p.start, p.entry, p.exit, p.end) - .024);
      error = Math.max(error, Math.abs(data.hyperbolaY(p.pencilPoint.x, -1) - p.pencilPoint.y));
      if (previous) {
        assert.ok(Math.abs(p.sweep - previous.sweep) < .02);
        assert.ok(Math.abs(p.pinSweep - previous.pinSweep) < .02);
        assert.ok(p.pencilPoint.distanceTo(previous.pencilPoint) < .01);
      }
      previous = p;
    }
    assert.ok(gap > .003, `crossing clearance ${gap}`);
    assert.ok(error < .004, `trace deviation ${error}`);
  } finally { disposeObject3D(model.root); }
});
test('405 rendered cord surfaces clear its pencil, lower pin and raised rule over the sweep',()=>{
 const m=create(),b=m.root.userData.blocks,targets=[b.pencilBarrel,b.lowerFocusPin.axle,b.lowerFocusPin.collar,b.ruleBody,...b.anchorBridge],surfaces=targets.map(t=>solidSurface(t.geometry));
 let queries=0;
 for(let i=0;i<=32;i++){
  m.update(8*i/32);m.root.updateMatrixWorld(true);
  for(const from of[b.focusCord,b.ruleCord,b.pencilWrap,b.pinWrap])for(let t=0;t<targets.length;t++){
   const matrix=targets[t].matrixWorld.clone().invert().multiply(from.matrixWorld),surface=surfaces[t];
   for(const sample of surfacePoints(from.geometry)){const p=sample.clone().applyMatrix4(matrix);if(surface.box.distanceToPoint(p)>.001)continue;queries++;assert.ok(!surface.inside(p)||surface.distance(p)<1e-6,`cord into ${targets[t].userData.role}, pose ${i}`);}
  }
  const geometry=b.pencilWrap.geometry,position=geometry.attributes.position,index=geometry.index,normals=geometry.attributes.normal;
  for(let j=0;j<index.count;j+=111){const ids=[0,1,2].map(k=>index.getX(j+k)),p=ids.map(k=>new THREE.Vector3().fromBufferAttribute(position,k)),normal=new THREE.Vector3().fromBufferAttribute(normals,ids[0]),face=new THREE.Vector3().crossVectors(p[1].sub(p[0]),p[2].sub(p[0]));assert.ok(face.dot(normal)>0,'wrap faces wind outward');}
  const local=b.rule.worldToLocal(b.pencil.getWorldPosition(new THREE.Vector3()));assert.ok(Math.abs(local.x)<1e-12);const edge = new THREE.Vector3(-m.root.userData.finiteCord.pencilRadius, local.y, 0);
  assert.ok(surfaces[3].distance(edge)<1e-7, 'barrel touches straight edge');
 }
 assert.ok(queries>1000);disposeObject3D(m.root);
});
test('405 pivot eye and depth layers remain physically open and graphite meets the trace',()=>{
 const m=create(),b=m.root.userData.blocks;m.root.updateMatrixWorld(true);
 const eye=solidSurface(b.ruleEye.geometry);assert.equal(eye.inside(new THREE.Vector3(0,0,0)),false);
 const transform=b.ruleEye.matrixWorld.clone().invert().multiply(b.upperFocusPin.axle.matrixWorld);for(const p of surfacePoints(b.upperFocusPin.axle.geometry))assert.equal(eye.inside(p.clone().applyMatrix4(transform)),false,'upper axle clears bored pivot eye');
 const rule=new THREE.Box3().setFromObject(b.ruleBody),pin=new THREE.Box3().setFromObject(b.lowerFocusPin.group);assert.ok(pin.max.z<rule.min.z);
 const point=b.pencilPoint.getWorldPosition(new THREE.Vector3());assert.equal(point.z,-.145);
 assert.equal(b.board.visible,false);assert.equal(b.boardFrame.visible,false);assert.equal(b.lowerThreadLoop.visible,false);assert.deepEqual(m.cameraDirection.toArray(),[0,0,1]);assert.equal(m.root.userData.cameraFov,8);assert.equal(m.root.userData.hideGround,true);
 m.root.traverse(o=>{for(const material of(Array.isArray(o.material)?o.material:[o.material]))if(material)assert.equal(material.fog,false);});disposeObject3D(m.root);
});

test('405 rule skims its winding and both focus pins fit the board seats', () => {
  const model = create(), b = model.root.userData.blocks;
  const bounds = mesh => new THREE.Box3().setFromObject(mesh, true);
  try {
    model.update(0);
    model.root.updateMatrixWorld(true);
    const board = solidSurface(b.drawingBoard.geometry);
    for (const pin of [b.upperFocusPin, b.lowerFocusPin]) {
      const collar = solidSurface(pin.collar.geometry);
      for (const point of surfacePoints(pin.axle.geometry)) {
        const local = pin.collar.worldToLocal(pin.axle.localToWorld(point));
        assert.ok(!collar.inside(local));
      }
      for (const point of surfacePoints(pin.collar.geometry)) {
        const local = b.drawingBoard.worldToLocal(pin.collar.localToWorld(point));
        assert.ok(board.signedDistance(local, .01) >= -1e-6, 'collar fits blind socket');
      }
    }
    const rule = bounds(b.ruleBody), pin = bounds(b.upperFocusPin.axle);
    assert.ok(rule.max.z - rule.min.z < .11);
    assert.ok(pin.max.z > rule.max.z && pin.max.z - rule.max.z < .015);
    const cord = model.root.userData.finiteCord;
    const gap = rule.min.z - cord.end.z - cord.cordRadius;
    assert.ok(gap > .03 && gap < .04);
    assert.ok(Math.abs(bounds(b.anchorBridge[0]).max.z - bounds(b.ruleEndCap).min.z) < 1e-6);
  } finally { disposeObject3D(model.root); }
});

test('405 both wrap meshes follow the solved thread through the reversal', () => {
  const model = create(), d = model.root.userData, b = d.blocks;
  const at = t => hyperbolaCordPath(d.stateAtTime(t));
  const distance = t => at(t).pencilPoint.distanceTo(d.geometry.upperFocus);
  // Reconstruct the centre of each ring from opposite vertices.
  function measure(mesh, first, last) {
    const {position} = mesh.geometry.attributes;
    const steps = 96, sides = 12;
    assert.equal(position.count, (steps + 1) * (sides + 1));
    let previous = first, length = 0;
    for (let i = 0; i <= steps; i++) {
      const a = i * (sides + 1);
      const point = new THREE.Vector3().fromBufferAttribute(position, a)
        .lerp(new THREE.Vector3().fromBufferAttribute(position, a + sides / 2), .5);
      if (i === 0) assert.ok(point.distanceTo(first) < 2e-7);
      else length += point.distanceTo(previous);
      previous = point;
    }
    assert.ok(previous.distanceTo(last) < 2e-7);
    return length;
  }
  try {
    const vertex = d.geometry.cycleDuration * (1 - d.geometry.sourcePhaseOffset);
    for (let i = 0; i <= 128; i++) {
      const t = vertex + 8 * i / 128;
      model.update(t);
      const p = d.finiteCord;
      const measured = measure(b.pinWrap, p.knot, p.start) + b.focusCord.scale.y
        + measure(b.pencilWrap, p.entry, p.exit) + b.ruleCord.scale.y;
      assert.ok(Math.abs(measured - p.fixedLength) < .00006, 'wrap tessellation');
      assert.ok(Math.abs(p.slidingSpeed - (distance(t + 1e-5) - distance(t - 1e-5)) / 2e-5) < 2e-8);
      if (i % 64 === 0) {
        assert.ok(Math.abs(p.pencilPoint.x) < 1e-12);
        assert.ok(Math.abs(p.pencilPoint.y + d.geometry.semiTransverseAxis) < 1e-12);
      }
    }
  } finally { disposeObject3D(model.root); }
});

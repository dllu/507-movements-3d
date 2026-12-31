import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {createAuthoredIntermittentMovement as create} from '../src/simulation/authored-intermittent.js';
import {surfacePoints,surfaceTriangles,solidSurface} from './helpers/solid-surface.mjs';
function audit() {
  const points = new Map(), solids = new Map(), triangles = new Map(), minima = {};
  let queries = 0;
  const check = (a, b, label, journal = false, dynamic = false) => {
    if (dynamic || !points.has(a.geometry)) points.set(a.geometry, surfacePoints(a.geometry));
    if (!solids.has(b.geometry)) solids.set(b.geometry, solidSurface(b.geometry));
    const solid = solids.get(b.geometry), matrix = b.matrixWorld.clone().invert().multiply(a.matrixWorld);
    const verify = point => {
      const gap = solid.signedDistance(point, .1); queries++;
      assert.ok(Number.isFinite(gap)); minima[label] = Math.min(minima[label] ?? .1, gap);
      assert.ok(gap >= -1e-5, `${label}: ${a.userData.role} -> ${b.userData.role}: ${gap}`);
      return gap;
    };
    let minimum = .1;
    for (const point of points.get(a.geometry)) minimum = Math.min(minimum, verify(point.clone().applyMatrix4(matrix)));
    // A long shaft's ends can lie beyond a thin journal. Intersect its actual
    // triangle edges with the journal's interior slices as well as vertices.
    if (journal) {
      if (!triangles.has(a.geometry)) triangles.set(a.geometry, surfaceTriangles(a.geometry));
      for (const triangle of triangles.get(a.geometry)) {
        const vertices = [triangle.a, triangle.b, triangle.c].map(p => p.clone().applyMatrix4(matrix));
        for (const axis of ['x', 'y', 'z']) for (const coordinate of [solid.box.min[axis] + 1e-6, (solid.box.min[axis] + solid.box.max[axis]) / 2, solid.box.max[axis] - 1e-6]) {
          for (let j = 0; j < 3; j++) {
            const a = vertices[j], b = vertices[(j + 1) % 3], t = (coordinate - a[axis]) / (b[axis] - a[axis]);
            if (t >= 0 && t <= 1) verify(a.clone().lerp(b, t));
          }
        }
      }
    }
    return minimum;
  };
  return { check, report: () => ({ queries, minima }) };
}

const shaftMesh=g=>g.userData.rotor.children.find(o=>o.isMesh);
test('240 checks both sides of all three wheel interfaces under lift and reverse load', () => {
  const m = create({id:240}), d = m.root.userData, {blocks:b, workingParts:p} = d, a = audit();
  const bodies = p.stops.map(({mesh}) => mesh);
  let maximumSeatedGap = 0;
  for (let i = 0; i <= 128; i++) {
    const t = d.geometry.cyclePeriod*i/128;
    m.update(t);
    m.root.updateMatrixWorld(true);
    const wheelBox = new THREE.Box3().setFromObject(b.wheelBody);
    for (const [j,body] of bodies.entries()) {
      const box = new THREE.Box3().setFromObject(body);
      assert.ok(box.min.z > wheelBox.min.z && box.max.z < wheelBox.max.z);
      const gap = a.check(body, b.wheelBody, 'stop/wheel');
      a.check(b.wheelBody, body, 'wheel/stop');
      if (t < .18 || t > 1.7) maximumSeatedGap = Math.max(maximumSeatedGap,gap);
      for (const other of bodies) if (other !== body) a.check(body,other,'stop/stop');
      assert.equal(p.stops[j].group.position.z, 0);
    }
  }
  console.log({maximumSeatedGap,...a.report()});
  assert.ok(maximumSeatedGap < .001);
});

test('240 retaining faces oppose clockwise rollback and push the stops towards their seats', () => {
  const m = create({id:240}), {geometry:g, blocks:b} = m.root.userData;
  m.update(0);
  m.root.updateMatrixWorld(true);
  const faces = surfaceTriangles(b.wheelBody.geometry), point = new THREE.Vector3();
  for (const {seat,pivot,liftSign} of g.stopDefinitions) {
    const local = new THREE.Vector3(seat.x,seat.y,0).applyMatrix4(b.wheelBody.matrixWorld.clone().invert());
    let best = Infinity, normal;
    for (const triangle of faces) {
      const gap = triangle.closestPointToPoint(local,point).distanceTo(local);
      if (gap < best) { best = gap; normal = triangle.getNormal(new THREE.Vector3()); }
    }
    normal.transformDirection(b.wheelBody.matrixWorld);
    assert.ok(best < 1e-6);
    assert.ok(-seat.cross(normal) > 1.5);
    assert.ok(seat.clone().sub(pivot).cross(normal) * liftSign < -.4);
  }
});

test('240 the actual flat spring meets the heel throughout the stroke and clears the wheel', () => {
  const m = create({id:240}), {blocks:b, geometry:g} = m.root.userData;
  const a = audit(), body = b.springPawlStopBody;
  let maxGap = 0;
  for (let i = 0; i <= 64; i++) {
    m.update(g.cyclePeriod*i/64);
    m.root.updateMatrixWorld(true);
    a.check(b.sSpring,body,'spring/heel',false,true);
    a.check(b.sSpring,b.wheelBody,'spring/wheel',false,true);
    // Rebuild the independent triangle index on each deformed leaf.
    const gap = audit().check(body,b.sSpring,'heel/spring');
    maxGap = Math.max(maxGap,gap);
  }
  console.log({maxGap,...a.report()});
  assert.ok(maxGap < .000002);
});

test('240 fitted shafts run through all three plates, the fixed eye and the wheel hub', () => {
  const m = create({id:240}), {blocks:b, geometry:g} = m.root.userData;
  const a = audit();
  for (let i = 0; i <= 16; i++) {
    m.update(g.cyclePeriod*i/16);
    m.root.updateMatrixWorld(true);
    for (const name of ['hookGravityStop','straightGravityStop','springPawlStop']) {
      const shaft = b[name + 'Pivot'];
      assert.ok(shaft.position.equals(b[name].position));
      a.check(shaftMesh(shaft),b[name + 'Body'],'pivot',true);
    }
    a.check(shaftMesh(b.wheelShaft),b.wheel.userData.hub,'wheel hub',true);
    a.check(shaftMesh(b.sSpringAnchorPin),b.sSpring,'spring eye',true);
  }
  console.log(a.report());
  for (const gap of Object.values(a.report().minima)) assert.ok(gap > .0037 && gap < .0041);
});

test('240 C has one entering tip and open space above and below the curled grip', () => {
  const m = create({id:240}), {blocks:b, geometry:g} = m.root.userData;
  m.update(0);
  m.root.updateMatrixWorld(true);
  const c = b.springPawlStopBody;
  const polygons = c.geometry.userData.plate.polygons;
  assert.equal(polygons.length,1);
  assert.equal(polygons[0].length,2);
  const ring = polygons[0][0].map(([x,y]) => new THREE.Vector3(x,y,0).applyMatrix4(c.matrixWorld));
  const deep = ring.map(p => p.length() < g.wheelOuterRadius-.1);
  assert.equal(deep.filter((v,i) => v && !deep.at(i-1)).length,1);
  const shape = solidSurface(c.geometry);
  const inv = c.matrixWorld.clone().invert();
  const at = (x,y) => shape.inside(new THREE.Vector3((x-214)*.014,(234-y)*.014,0).applyMatrix4(inv));
  for (const p of [[155,377],[173,410],[214,386]]) assert.equal(at(...p),false);
  for (const p of [[148,411],[168,394],[202,388]]) assert.equal(at(...p),true);
});

test('240 keeps stable buffers and an unobstructed comparison view', () => {
  const m = create({id:240}), d = m.root.userData, buffers = new Map();
  m.root.traverseVisible(o => { if (o.isMesh) buffers.set(o,o.geometry.attributes.position.array); });
  for (let i = 0; i <= 32; i++) m.update(i/32*d.geometry.cyclePeriod);
  for (const [o,buffer] of buffers) {
    assert.equal(o.geometry.attributes.position.array,buffer);
    assert.ok(o.castShadow);
    assert.equal(o.material.fog,false);
  }
  assert.equal(d.hideGround,true);
  assert.ok(m.cameraDirection.z > 15);
  assert.ok(d.minimumDisplayCycleSeconds >= 3);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createAuthoredGearMovement as create } from '../src/simulation/authored-gears.js';
import { solidSurface, surfacePoints, surfaceTriangles } from './helpers/solid-surface.mjs';

const make = () => create({id:239});
const at = (m, t) => { m.update(t); m.root.updateMatrixWorld(true); };
const zAxis = new THREE.Vector3(0, 0, 1);

test('239 the right head fills the tooth space and permits negligible rotation when seated', () => {
  const m = make(), d = m.root.userData, b = d.blocks, g = d.geometry;
  at(m, d.canonicalTimes.rightStopLock);
  const stop = b.rightStop.userData.body, gear = b.gearBody;
  // Slice across the two rendered solids in the common working plane.
  const radial = new THREE.Vector3(1,0,0).applyAxisAngle(zAxis, g.designs.right.center);
  const width = (part, radius) => {
    const faces = surfaceTriangles(part.geometry).map(f => {
      for (const v of [f.a,f.b,f.c]) v.applyMatrix4(part.matrixWorld);
      return f;
    });
    return [-1,1].map(sign => {
      const ray = new THREE.Ray(radial.clone().multiplyScalar(radius),
        radial.clone().applyAxisAngle(zAxis,sign*Math.PI/2));
      const hit = new THREE.Vector3();
      let nearest = Infinity;
      for (const f of faces) if (ray.intersectTriangle(f.a,f.b,f.c,false,hit)) {
        nearest = Math.min(nearest,hit.distanceTo(ray.origin));
      }
      return nearest;
    }).reduce((a,b) => a+b);
  };
  const pitchFill = width(stop,g.gearPitchRadius) / width(gear,g.gearPitchRadius);
  const headFill = width(stop,2.51) / width(gear,2.51);
  assert.ok(pitchFill > 0.97 && pitchFill < 1);
  assert.ok(headFill > 0.99 && headFill < 1);
  assert.ok(width(stop,2.16) < 0.07, 'narrow lead below the full-width seat');

  // Try rotating the wheel either way with only the right stop down.
  // A sampled point entering a tooth sets an upper bound on free travel.
  const field = solidSurface(gear.geometry), transform = gear.matrixWorld.clone().invert().multiply(stop.matrixWorld);
  const points = surfacePoints(stop.geometry).map(p => p.applyMatrix4(transform))
    .filter(p => p.length() < 2.68);
  const limits = [-1,1].map(sign => {
    const enters = a => points.some(p => field.inside(p.clone().applyAxisAngle(zAxis, -sign*a)));
    let lo = 0, hi = 0.005;
    assert.ok(!enters(lo) && enters(hi));
    for (let i=0; i<16; i++) {
      const mid = (lo+hi)/2;
      if (enters(mid)) hi=mid;
      else lo=mid;
    }
    return hi;
  });
  const backlashDegrees = THREE.MathUtils.radToDeg(limits[0]+limits[1]);
  console.log({pitchFill, headFill, backlashDegrees});
  assert.ok(backlashDegrees < 0.06);
});

test('239 actual tooth faces oppose the drive at each catch', () => {
  const m = make(), d = m.root.userData, b = d.blocks;
  const faces = surfaceTriangles(b.gearBody.geometry);
  for (const side of ['left','right']) {
    at(m, d.canonicalTimes[side + 'StopLock']);
    const stop = b[side+'Stop'].userData.body;
    const transform = b.gearBody.matrixWorld.clone().invert().multiply(stop.matrixWorld);
    const points = surfacePoints(stop.geometry).map(p => p.applyMatrix4(transform)).filter(p => p.length() < 2.68);
    const sign = side === 'left' ? 1 : -1;
    let minimum = Infinity, moment = 0;
    const hit = new THREE.Vector3();
    for (const face of faces) {
      const n = face.getNormal(new THREE.Vector3());
      if (Math.abs(n.z) > 0.1 || sign * (face.a.x*n.y - face.a.y*n.x) <= 0) continue;
      for (const p of points) {
        const gap = face.closestPointToPoint(p,hit).distanceTo(p);
        if (gap < minimum) {
          minimum = gap;
          moment = -(hit.x*n.y - hit.y*n.x);
        }
      }
    }
    console.log({side,minimum,moment});
    assert.ok(minimum < 0.001 && sign * moment < -2);
    const field = solidSurface(b.gearBody.geometry);
    assert.ok(points.some(p => field.signedDistance(p.applyAxisAngle(zAxis,-sign * 0.002)) < -0.002));
  }
});

test('239 both finished plates clear the actual wheel on approach, impact and release', () => {
  const m = make(), b = m.root.userData.blocks, wheel = b.gearBody, field = solidSurface(wheel.geometry);
  const parts = [b.leftStop.userData.body, b.rightStop.userData.body];
  const samples = parts.map(p => surfacePoints(p.geometry));
  let minimum = Infinity;
  const times = Array.from({length:97}, (_,i) => 6*i/96);
  for (const impact of [0.912,3.926875]) for (let k=-8; k<=20; k++) times.push(impact+k/16000);
  for (const t of times) {
    at(m, t);
    for (const [j, part] of parts.entries()) {
      const transform = wheel.matrixWorld.clone().invert().multiply(part.matrixWorld);
      for (const p of samples[j]) {
        const q = p.clone().applyMatrix4(transform);
        if (Math.hypot(q.x,q.y) > 2.66) continue;
        const gap = field.signedDistance(q,0.01);
        minimum = Math.min(minimum, gap);
        assert.ok(gap > 0, `${part.userData.role} at ${t}: ${gap}`);
      }
      const a = new THREE.Box3().setFromObject(part), z = new THREE.Box3().setFromObject(wheel);
      assert.ok(Math.min(a.max.z,z.max.z)-Math.max(a.min.z,z.min.z) > 0.339);
    }
  }
  console.log({minimumSelectedWorkingSurfaceClearance: minimum});
});

test('239 the two pins and arbor run through the bores throughout the stroke', () => {
  const m = make(), b = m.root.userData.blocks;
  const pairs = [];
  for (const side of ['left','right']) {
    const pin = b[side+'PivotShaft'].userData.rotor.children[0];
    const {body,hub} = b[side+'Stop'].userData;
    pairs.push([pin,body],[pin,hub]);
  }
  const shaft = b.gearShaft.userData.rotor.children[0];
  pairs.push([shaft,b.gearBody],[shaft,b.gearHub]);
  const cache = pairs.map(([pin,body])=>({pin,body,points:surfacePoints(pin.geometry),field:solidSurface(body.geometry)}));
  for (const t of [0,0.88,1.75,2.3,3.93,4.14,5.2,6]) {
    at(m,t);
    for (const {pin,body,points,field} of cache) {
      const transform = body.matrixWorld.clone().invert().multiply(pin.matrixWorld);
      for (const p of points) assert.ok(field.signedDistance(p.clone().applyMatrix4(transform)) > 0.003);
    }
  }
});

test('239 full-sweep bounds fit all visible vertices and updates retain all buffers', () => {
  const m = make(), d = m.root.userData, meshes = [];
  m.root.traverse(o => { if (o.isMesh) meshes.push([o,o.geometry]); });
  const p = new THREE.Vector3();
  for (let i=0; i<=32; i++) {
    at(m, i * d.geometry.cyclePeriod / 32);
    for (const [o,g] of meshes) {
      assert.equal(o.geometry,g);
      assert.equal(o.material.fog,false);
      assert.ok(o.visible);
      for (let j=0; j<g.attributes.position.count; j++) {
        p.fromBufferAttribute(g.attributes.position,j).applyMatrix4(o.matrixWorld);
        assert.ok(d.cameraFitBounds.containsPoint(p), `${o.userData.role}: ${p.toArray()}`);
      }
    }
  }
  assert.equal(d.minimumDisplayCycleSeconds,6);
  assert.equal(d.hideGround,true);
});

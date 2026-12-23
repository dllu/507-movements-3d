import * as THREE from 'three';
import {WaterSpray} from './water-stream.js';

// Open spout along local +x. Build a single U section and keep its two
// lips at the same elevation, even for runs almost opposite the x axis.
export function wheelFlume(length, halfWidth, wall, top, direction) {
  const inner = halfWidth - wall;
  const section = new THREE.Shape([
    [-halfWidth, -0.1], [halfWidth, -0.1], [halfWidth, top], [inner, top],
    [inner, -0.05], [-inner, -0.05], [-inner, top], [-halfWidth, top],
  ].map(([x, y]) => new THREE.Vector2(x, y)));
  const geometry = new THREE.ExtrudeGeometry(section, {depth: length, bevelEnabled: false})
    .translate(0, 0, -length / 2).rotateY(Math.PI / 2);
  const across = new THREE.Vector3(-direction.z, 0, direction.x).normalize();
  const up = new THREE.Vector3().crossVectors(across, direction);
  const rotation = new THREE.Matrix4().makeBasis(direction, up, across);
  return {geometry, rotation};
}

// A small fraction of the sheet breaks into drops. Sample by flight time,
// so the drops follow the same release history even when the outlet moves.
// The stream samples have uniform time steps, including partially wet paths.
export function wheelSpray(stream, {
  seed, cyclePeriod, lifetime, spread, count, radius, floor = -Infinity,
}) {
  const spray = new WaterSpray({
    origin: new THREE.Vector3(), velocity: new THREE.Vector3(), spread: 1,
    seed, cyclePeriod, lifetime, count, radius, color: 0x79c5d6, opacity: 0.75,
  });
  const p = new THREE.Vector3();
  spray.userData.role = 'water-spray-from-' + stream.userData.role;
  spray.update = (time) => {
    const {points, times, flows} = stream.path;
    const end = times.length - 1, span = times[end] - times[0];
    let live = 0;
    if (stream.visible && span > 0) for (const d of spray.drops) {
      const age = THREE.MathUtils.euclideanModulo(time + d.phase * spray.life, spray.life);
      const t = (age - times[0]) * end / span;
      if (t <= 0 || t >= end) continue;
      const i = Math.floor(t);
      const flow = flows ? THREE.MathUtils.lerp(flows[i], flows[i + 1], t - i) : 1;
      if (flow < 0.04) continue;
      p.lerpVectors(points[i], points[i + 1], t - i);
      p.x += d.v.x * age * spread.x;
      p.y += d.v.y * age * spread.y;
      p.z += d.v.z * age * spread.z;
      const fade = Math.min(1, age / 0.18, (spray.life - age) / 0.1, (p.y - floor) / 0.12);
      if (fade <= 0) continue;
      const r = radius * d.size * fade * Math.sqrt(flow);
      spray.matrix4.makeScale(r, 1.75 * r, r).setPosition(p);
      spray.setMatrixAt(live++, spray.matrix4);
    }
    spray.count = live;
    spray.visible = live > 0;
    spray.instanceMatrix.needsUpdate = true;
  };
  return spray;
}

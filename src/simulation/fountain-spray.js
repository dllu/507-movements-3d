import * as THREE from 'three';
import {WaterStream, ballisticPath, STREAM_GRAVITY, mulberry32} from './water-stream.js';

// Brown's jets spread into spray as they turn over. Keep a connected
// liquid core while it rises. Limit its thickness by the local curvature
// radius v³/(g v_horizontal), particularly on the nearly vertical jets.
export function fountainJet({origin, velocity, endY, cyclePeriod, radius, throat = radius}) {
  // End the continuous mesh at breakup. Retain the complete trajectory
  // for the droplets so there is no tube inside the falling spray.
  const trajectory = ballisticPath({origin, velocity, endY, samples: 64});
  const path = ballisticPath({origin, velocity, duration: .51 * trajectory.times.at(-1), samples: 36});
  const horizontal = Math.hypot(velocity.x, velocity.z);
  const stream = new WaterStream(path, {
    width: radius, cyclePeriod, streakRate: 3.6, opacity: .54,
    widthAxis: new THREE.Vector3(-velocity.z, 0, velocity.x).normalize(),
    fadeOut: .18,
    section(i, u, [a]) {
      const curl = .68 * path.speeds[i] ** 3 / (STREAM_GRAVITY * horizontal);
      const width = THREE.MathUtils.lerp(throat, Math.min(a, 1.38 * radius), THREE.MathUtils.smoothstep(u, 0, .27));
      const r = Math.min(width, curl) * (1 - .82 * THREE.MathUtils.smoothstep(u, .5, 1));
      return [r, r];
    },
  });
  stream.trajectory = trajectory;
  stream.renderOrder = 2;
  return stream;
}

// One draw call per plume. Drops follow the same parabolas as the cores
// with a small horizontal velocity variation. Time of flight, and hence
// impact height, is unchanged. Stretch along the instantaneous velocity.
export function fountainSpray(jets, period, radius) {
  const perJet = 9;
  const spray = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 10, 7),
    new THREE.MeshStandardMaterial({
      color: 0x389abc, metalness: .02, roughness: .17, transparent: true,
      depthWrite: false, opacity: .75, fog: false,
    }), jets.length * perJet,
  );
  spray.renderOrder = 3;
  spray.frustumCulled = false;
  spray.userData.role = 'falling-spray-from-fountain-jets';
  const random = mulberry32(507);
  const up = new THREE.Vector3(0, 1, 0);
  const drops = jets.flatMap(({trajectory: path}) => {
    const start = path.points[0], flight = path.times.at(-1);
    const v = path.points.at(-1).clone().sub(start).divideScalar(flight);
    v.y += .5 * STREAM_GRAVITY * flight;
    // Phase quantisation keeps the loop seamless even for a short cycle.
    const turns = Math.max(1, Math.round(period / (.49 * flight)));
    return Array.from({length: perJet}, (_, i) => ({
      // A little azimuthal spread breaks up the regular spokes. Keep
      // the fan narrow so rear-facing jets stay behind the section.
      start, v: v.clone().applyAxisAngle(up, (random() - .5) * .17), flight, turns,
      phase: (i + random()) / perJet,
      spread: .93 + .14 * random(),
      size: radius * (.64 + .68 * random()),
    }));
  });
  const point = new THREE.Vector3(), tangent = new THREE.Vector3();
  const scale = new THREE.Vector3(), rotation = new THREE.Quaternion(), matrix = new THREE.Matrix4();
  spray.update = time => {
    for (let i = 0; i < drops.length; i++) {
      const {start, v, flight, turns, phase, spread, size} = drops[i];
      const age = THREE.MathUtils.euclideanModulo(time / period * turns + phase, 1);
      const t = (.51 + .49 * age) * flight;
      const r = size * THREE.MathUtils.smoothstep(age, 0, .07) * (1 - THREE.MathUtils.smoothstep(age, .93, 1));
      tangent.set(v.x * spread, v.y - STREAM_GRAVITY * t, v.z * spread);
      point.copy(start).addScaledVector(tangent, t);
      point.y += .5 * STREAM_GRAVITY * t * t;
      scale.set(r, r * (1.15 + .51 * tangent.length()), r);
      rotation.setFromUnitVectors(up, tangent.normalize());
      spray.setMatrixAt(i, matrix.compose(point, rotation, scale));
    }
    spray.instanceMatrix.needsUpdate = true;
  };
  spray.update(0);
  return spray;
}

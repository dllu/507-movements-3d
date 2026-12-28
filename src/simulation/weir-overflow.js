import * as THREE from 'three';
import {STREAM_GRAVITY, waterStreamMaterial} from './water-stream.js';

const sillSteps = 6, fallSteps = 48, samples = sillSteps + fallSteps + 1;

// A rectangular nappe. Each of the four strips has its own two vertices
// per section so the corners stay sharp. Both ends open into the pools.
export class WeirOverflow extends THREE.Mesh {
  constructor(halfWidth, tailLevel, period) {
    const geometry = new THREE.BufferGeometry();
    const material = waterStreamMaterial({opacity: .52});
    super(geometry, material);
    this.userData.waterStream = true;
    this.renderOrder = 2;
    this.halfWidth = halfWidth;
    this.tailLevel = tailLevel;
    this.streakRate = Math.round(3.3 * period) / period;
    this.path = {
      points: Array.from({length: samples}, () => new THREE.Vector3()),
      times: new Float64Array(samples),
      speeds: new Float64Array(samples),
    };
    this.impact = {left: new THREE.Vector2(), right: new THREE.Vector2(), halfWidth};

    geometry.userData.deforming = true;
    for (const [name, size] of [['position', 3], ['uv', 2], ['color', 4]]) {
      geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(samples * 8 * size), size));
    }
    const indices = [];
    const {color, uv} = geometry.attributes;
    const tint = new THREE.Color(), foam = new THREE.Color(0xf2f8fb);
    const across = [0, 1.1, 1.1, 1.5, 1.5, 2.6, 2.6, 3];
    for (let i = 0; i < samples; i++) {
      const white = .54 * THREE.MathUtils.smoothstep(i / (samples - 1), .83, 1);
      tint.copy(material.userData.tint).lerp(foam, white);
      for (let j = 0; j < 8; j++) {
        const k = i * 8 + j;
        uv.setX(k, across[j]);
        color.setXYZW(k, tint.r, tint.g, tint.b, 1);
        if (i < samples - 1 && j % 2 === 0) indices.push(k, k + 1, k + 8, k + 8, k + 1, k + 9);
      }
    }
    geometry.setIndex(indices);
  }

  // Run along the tilted sill from the actual head section, then let the
  // centre line fall ballistically to the downstream free surface.
  setPath(bottom, surface, direction, run, speed) {
    const {points, speeds, times} = this.path;
    const {position, uv} = this.geometry.attributes;
    const g = STREAM_GRAVITY;
    const vx = speed * direction.x, vy = speed * direction.y;
    const lipX = (bottom.x + surface.x) / 2 + run * direction.x;
    const lipY = (bottom.y + surface.y) / 2 + run * direction.y;
    const halfDepth = surface.distanceTo(bottom) / 2;
    const duration = (vy + Math.sqrt(vy * vy + 2 * g * (lipY - this.tailLevel))) / g;
    for (let i = 0; i < samples; i++) {
      const u = (i - sillSteps) / fallSteps;
      const t = u < 0 ? (i / sillSteps - 1) * run / speed : u * duration;
      const fall = Math.max(0, t);
      const point = points[i];
      point.set(lipX + vx * t, lipY + vy * t - .5 * g * fall * fall, 0);
      if (i === samples - 1) point.y = this.tailLevel;
      times[i] = t;
      speeds[i] = Math.hypot(vx, vy - g * fall);

      // Keep width times normal depth proportional to 1/speed. Near the
      // pool shear the section along the velocity to end on a horizontal
      // rectangle without changing that normal depth.
      const ratio = speed / speeds[i];
      const width = this.halfWidth * ratio ** .12, depth = halfDepth * ratio ** .88;
      const nx = (g * fall - vy) / speeds[i], ny = vx / speeds[i];
      const flat = THREE.MathUtils.smoothstep(u, .65, 1);
      const dx = depth * (flat ? THREE.MathUtils.lerp(nx, 1 / nx, flat) : nx);
      const dy = depth * ny * (1 - flat);
      const topX = i ? point.x + dx : surface.x, topY = i ? point.y + dy : surface.y;
      const lowX = i ? point.x - dx : bottom.x, lowY = i ? point.y - dy : bottom.y;
      const k = i * 8;
      position.setXYZ(k, topX, topY, -width);
      position.setXYZ(k + 1, topX, topY, width);
      position.setXYZ(k + 2, topX, topY, width);
      position.setXYZ(k + 3, lowX, lowY, width);
      position.setXYZ(k + 4, lowX, lowY, width);
      position.setXYZ(k + 5, lowX, lowY, -width);
      position.setXYZ(k + 6, lowX, lowY, -width);
      position.setXYZ(k + 7, topX, topY, -width);
      for (let j = 0; j < 8; j++) uv.setY(k + j, t * this.streakRate);
      if (i === samples - 1) {
        this.impact.left.set(lowX, lowY);
        this.impact.right.set(topX, topY);
        this.impact.halfWidth = width;
      }
    }
    position.needsUpdate = true;
    uv.needsUpdate = true;
    this.geometry.computeVertexNormals();
    this.geometry.computeBoundingSphere();
    this.geometry.computeBoundingBox();
  }

  update(time) {
    const offset = -THREE.MathUtils.euclideanModulo(time * this.streakRate, 1);
    this.material.map.offset.y = this.material.normalMap.offset.y = offset;
  }
}

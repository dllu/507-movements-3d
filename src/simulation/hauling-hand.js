import * as THREE from 'three';
import { LaidRopeGeometry } from './laid-rope.js';
import { PALETTE, markShadows, matte } from './primitives.js';
import { figureGeometry, figureMeshInfo } from './figure-meshes.js';

// Local +X runs up the rope. The finger pads face the viewer in plate 12.
// The walker holds a much thicker rail and has his own, more open grasp.
const HAND_SCALE = 1.65;
const CM = 0.031;

function fitChannel(position, bakedRadius, radius) {
  const change = radius - bakedRadius;
  const falloff = Math.max(0.05, 1.6 * Math.abs(change));
  for (let i = 0; i < position.length; i += 3) {
    const r = Math.hypot(position[i + 1], position[i + 2]);
    const weight = THREE.MathUtils.clamp(1 - (r - bakedRadius) / falloff, 0, 1);
    const scale = 1 + change * weight / r;
    position[i + 1] *= scale;
    position[i + 2] *= scale;
  }
}

// A circular bend joins the palm to the straight forearm. Apply the very
// same map to the cloth so that its axis always follows the wrist.
function bendWrist(position, angle) {
  if (Math.abs(angle) < 1e-8) return;
  const [, y0] = figureMeshInfo('hand-fist').wrist;
  const start = -5.2 * CM, length = 5.4 * CM;
  const r = length / angle;
  for (let i = 0; i < position.length; i += 3) {
    const distance = start - position[i];
    if (distance <= 0) continue;
    const turn = angle * Math.min(1, distance / length);
    const sin = Math.sin(turn), cos = Math.cos(turn);
    const along = Math.max(0, distance - length), across = position[i + 1] - y0;
    position[i] = start - (r + across) * sin - along * cos;
    position[i + 1] = y0 + r * (cos - 1) + across * cos - along * sin;
  }
}

// Bend only below the heel of the palm. Always start from the same pose
// so reversing or scrubbing the pull cannot accumulate a twist.
function wristPose(geometry, moving) {
  const { position } = geometry.attributes;
  const straight = moving ? position.array.slice() : null;
  if (moving) position.setUsage(THREE.DynamicDrawUsage);
  return (angle) => {
    if (straight) position.array.set(straight);
    bendWrist(position.array, angle);
    position.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
  };
}

// Flared, gathered linen with a turned edge at the wrist and a darker
// sleeve behind it. Rows run from the inside seam to the cut end.
function sleeve() {
  const profile = [
    [11.5, 2.86, 0, 0x846c4e], [11.27, 3.28, .025, 0xcbb796],
    [11.28, 3.60, .037, 0xf1ddbb], [11.41, 3.69, .038, 0xf4e6c9],
    [11.55, 3.64, .036, 0xe2d1b2], [11.62, 3.57, .036, 0xc4ae89],
    [12.05, 3.62, .045, 0xe1ceab], [12.67, 3.92, .06, 0xf0ddbe],
    [13.30, 4.32, .09, 0xf3e7d1], [13.50, 4.34, .093, 0xd2bd9a],
    [13.55, 4.18, .08, 0xb09a78], [13.55, 3.95, .06, 0x5b5044],
    [13.58, 3.92, .06, 0x253447], [13.72, 4.09, .06, 0x304459],
    [14.03, 4.20, .047, 0x425871], [14.88, 4.51, .05, 0x354f68],
    [16.20, 4.82, .064, 0x394f64], [17.90, 5.07, .073, 0x37495e],
    [18.14, 5.04, .074, 0x304358], [18.24, 4.96, .07, 0x223548],
    [18.24, 4.62, .037, 0x172633],
  ];
  const positions = [], colors = [], index = [];
  const sides = 96;
  const [, wy, wz] = figureMeshInfo('hand-fist').wrist;
  const color = new THREE.Color();
  profile.forEach(([depth, radius, ripple, shade], row) => {
    for (let i = 0; i < sides; i++) {
      const a = 2 * Math.PI * i / sides;
      const fold = Math.cos(9 * a + depth * 0.27) + 0.36 * Math.cos(6 * a + depth * 0.16);
      const r = CM * radius * (1 + fold * ripple);
      positions.push(-depth * CM, wy + r * Math.cos(a), wz + 0.83 * r * Math.sin(a));
      color.setHex(shade).multiplyScalar(1 + 1.8 * fold * ripple).toArray(colors, 3 * (row * sides + i));
      if (!row) continue;
      const j = row * sides + i, k = row * sides + (i + 1) % sides;
      index.push(j - sides, j, k, j - sides, k, k - sides);
    }
  });
  // Fan from the centre, since the gathered outer rim is concave.
  const end = positions.length / 3, last = end - sides;
  for (const [depth, , , shade] of [profile[0], profile.at(-1)]) {
    positions.push(-depth * CM, wy, wz);
    color.setHex(shade).toArray(colors, colors.length);
  }
  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides;
    index.push(end, i, next, end + 1, last + next, last + i);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  return geometry;
}

function skinGeometry(name, radius) {
  const { channelRadius, skinTint } = figureMeshInfo(name);
  const geometry = figureGeometry(name, position => {
    fitChannel(position, channelRadius, radius);
  });
  // Two baked bytes per vertex. Preserve the base skin colour in exposed
  // areas and add a little reflected warmth in the finger creases.
  const tint = atob(skinTint);
  const colors = new Float32Array(geometry.attributes.position.array.length);
  for (let i = 0; i < geometry.attributes.position.count; i++) {
    const shade = tint.charCodeAt(i * 2) / 255;
    const nail = tint.charCodeAt(i * 2 + 1) / 255;
    colors[3 * i] = (1 - 0.78 * shade) * (1 + 0.13 * nail);
    colors[3 * i + 1] = (1 - 0.91 * shade) * (1 + 0.37 * nail);
    colors[3 * i + 2] = (1 - 0.97 * shade) * (1 + 0.89 * nail);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

export function makeGripFist(radius, scale, material) {
  const skin = material.clone();
  skin.vertexColors = true;
  const fist = new THREE.Mesh(skinGeometry('rail-grip', radius / scale), skin);
  fist.scale.setScalar(scale);
  fist.name = 'grip-fist';
  return fist;
}

export function makeHaulingHand(ropeDirection, ropeRadius, {
  clearance = 0.005, entry = 0, deflection = 0, movingWrist = false,
} = {}) {
  const hand = new THREE.Group();
  hand.name = 'plate-12-hauling-hand';
  const grip = new THREE.Group();
  const path = new THREE.CurvePath();
  grip.rotation.z = Math.atan2(ropeDirection.y, ropeDirection.x) + deflection;
  const tangent = new THREE.Vector3(Math.cos(grip.rotation.z), Math.sin(grip.rotation.z), 0);
  if (deflection) {
    // In 012 the taut diagonal eases into a more upright grasp. Both
    // tangents and the attachment at the end of the loaded span are fixed.
    const corner = ropeDirection.clone().multiplyScalar(-0.046);
    const top = corner.clone().addScaledVector(tangent, -0.046);
    path.add(new THREE.QuadraticBezierCurve3(new THREE.Vector3(), corner, top));
    grip.position.copy(top).addScaledVector(tangent, -entry);
  }
  grip.scale.setScalar(HAND_SCALE);
  hand.add(grip);
  const turn = THREE.MathUtils.degToRad(54) - 0.95 * grip.rotation.z;
  const skin = matte(0xd99267, { metalness: 0, roughness: 0.78 });
  skin.vertexColors = true;
  const fist = new THREE.Mesh(skinGeometry('hand-fist', (ropeRadius + clearance) / HAND_SCALE), skin);
  fist.name = 'hand-fist';
  const cloth = matte(0xffffff, { metalness: 0, roughness: 0.89 });
  cloth.vertexColors = true;
  const cuff = new THREE.Mesh(sleeve(), cloth);
  cuff.name = 'hand-cuff';
  grip.add(fist, cuff);
  const bendArm = wristPose(fist.geometry, movingWrist);
  const bendCloth = wristPose(cuff.geometry, movingWrist);
  const setFlex = (flex) => {
    bendArm(turn + flex);
    bendCloth(turn + flex);
  };
  setFlex(0);
  if (movingWrist) hand.userData.setWristFlex = setFlex;

  // Keep the loose end straight through the fingers. Past the little
  // finger it hangs down on the rope side of the wrist.
  const exit = grip.position.clone().addScaledVector(tangent, -0.206);
  const vertical = new THREE.Vector3(0, -1, 0);
  path.add(new THREE.LineCurve3(grip.position.clone().addScaledVector(tangent, entry), exit));
  const plumb = exit.clone().addScaledVector(tangent, -0.097).addScaledVector(vertical, 0.28);
  path.add(new THREE.CubicBezierCurve3(exit, exit.clone().addScaledVector(tangent, -0.097),
    plumb.clone().addScaledVector(vertical, -0.16), plumb));
  path.add(new THREE.LineCurve3(plumb, plumb.clone().addScaledVector(vertical, 0.78 - entry)));
  const tail = new THREE.Mesh(new LaidRopeGeometry(path, 48, ropeRadius, 8, false),
    matte(PALETTE.belt, { roughness: 0.76 }));
  tail.name = 'loose-rope-tail';
  hand.add(tail);
  markShadows(hand);
  return hand;
}

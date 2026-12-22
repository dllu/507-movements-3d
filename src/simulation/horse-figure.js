import * as THREE from 'three';
import { bendingLimbGeometry, figureGeometry } from './figure-meshes.js';
import { horseJoints } from './horse-walk.js';
import { matte } from './primitives.js';

const { smoothstep } = THREE.MathUtils;
const bay = new THREE.Color(0xb05c32);
const chestnut = new THREE.Color(0x78361e);
const points = new THREE.Color(0x3a221d);
const muzzle = new THREE.Color(0x64433a);
const ivory = new THREE.Color(0xf2ddbe);

function shade(geometry, paint) {
  const { position } = geometry.attributes;
  const colors = new Float32Array(position.array.length);
  const color = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    paint(color, position.getX(i), position.getY(i), position.getZ(i));
    color.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

function coatColor(color, x, y, z) {
  color.copy(chestnut).lerp(bay, smoothstep(y + 0.16 * Math.abs(z), -0.33, 0.24));
  if (x > -0.87) return;
  color.lerp(muzzle, smoothstep(-x - 0.5 * y, 0.914, 1.065));
  color.lerp(points, smoothstep(y, 0.684, 0.759));
  // A blaze follows the convex nose bridge, widening over the forehead.
  const width = 0.018 + 0.028 * Math.exp(-((y - 0.507) ** 2) / 0.0025);
  const blaze = smoothstep(-x - 0.42 * y, 0.816, 0.873)
    * smoothstep(0.582 - y, 0, 0.05) * smoothstep(y, 0.24, 0.31);
  color.lerp(ivory, blaze * (1 - smoothstep(Math.abs(z), width - 0.012, width + 0.012)));
}

function facialDetails() {
  const face = new THREE.Group();
  const eyes = [];
  const iris = matte(0x21120e, { metalness: 0, roughness: 0.28 });
  const nostril = matte(0x231614, { roughness: 1 });
  const glint = matte(0xffefcc);
  const shape = new THREE.SphereGeometry(1, 24, 16);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(shape, iris);
    eye.scale.set(0.031, 0.016, 0.012);
    eye.position.set(-1.046, 0.473, 0.081 * side);
    eye.rotation.z = -0.22;
    const highlight = new THREE.Mesh(shape, glint);
    highlight.scale.set(0.15, 0.23, 0.12);
    highlight.position.set(-0.24, 0.30, 0.91 * side);
    eye.add(highlight);
    const nose = new THREE.Mesh(shape, nostril);
    nose.position.set(-1.19, 0.235, 0.079 * side);
    nose.scale.set(0.025, 0.013, 0.010);
    nose.rotation.set(0, -0.25 * side, 0.98);
    face.add(eye, nose);
    eyes.push(eye);
  }
  return { face, eyes };
}

function animateSurface(mesh, prepare) {
  const geometry = mesh.geometry;
  const position = geometry.attributes.position;
  position.setUsage(THREE.DynamicDrawUsage);
  const rest = position.array.slice();
  const deform = prepare(rest);
  return (state) => {
    deform(state, position.array);
    position.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
  };
}

// Blend the head's rigid nod into the withers, and carry the lower part
// of each muscle with the corresponding elbow or stifle. The midline
// stays on the barrel as it sways from one supporting side to the other.
function bodySkin(rest) {
  const weights = new Float32Array(rest.length);
  for (let i = 0; i < rest.length; i += 3) {
    const x = rest[i], y = rest[i + 1], z = rest[i + 2];
    weights[i] = smoothstep(-x + 0.26 * y, 0.49, 0.92);
    weights[i + 1] = smoothstep(-y, -0.14, 0.24) * smoothstep(Math.abs(z), 0.038, 0.146)
      * smoothstep(Math.abs(x + 0.065), 0.05, 0.30);
    weights[i + 2] = (x < -0.065 ? 0 : 1) + (z > 0 ? 0 : 2);
  }
  return ({ neckAngle, legStates, bodyZ }, out) => {
    const c = Math.cos(neckAngle) - 1, s = Math.sin(neckAngle);
    for (let i = 0; i < rest.length; i += 3) {
      const x = rest[i], y = rest[i + 1];
      const neck = weights[i], limb = weights[i + 1], leg = legStates[weights[i + 2]];
      out[i] = x + neck * (c * (x + 0.53) - s * (y - 0.18)) + limb * leg.dx;
      out[i + 1] = y + neck * (s * (x + 0.53) + c * (y - 0.18)) + limb * leg.dy;
      out[i + 2] = rest[i + 2] - limb * bodyZ;
    }
  };
}

function tailSkin(rest) {
  const weight = new Float32Array(rest.length / 3);
  for (let i = 0; i < rest.length; i += 3) {
    weight[i / 3] = smoothstep(rest[i] - rest[i + 1], 0.08, 1.28);
  }
  return ({ gaitPhase }, out) => {
    for (let i = 0; i < rest.length; i += 3) {
      const w = weight[i / 3];
      out[i] = rest[i] + 0.046 * w * Math.sin(gaitPhase - 2.7 * w);
      out[i + 2] = rest[i + 2] + 0.11 * w * Math.cos(gaitPhase / 2 - 1.9 * w);
    }
  };
}

export function makeHorse() {
  const animal = new THREE.Group();
  animal.userData.role = 'animal-held-at-one-side-while-walking-up-moving-interior';
  const coat = matte(0xffffff, { metalness: 0, roughness: 0.75 });
  coat.vertexColors = true;
  const hair = matte(0x3e231d, { metalness: 0, roughness: 0.6 });
  const horn = matte(0x352c28, { metalness: 0, roughness: 0.48 });
  const torso = new THREE.Mesh(figureGeometry('horse-body'), [coat, hair]);
  torso.userData.role = 'engraved-horse-body-neck-and-head';
  shade(torso.geometry, coatColor);
  const { face, eyes } = facialDetails();
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0.667, 0.199, 0);
  const tail = new THREE.Mesh(figureGeometry('horse-tail'), hair);
  tail.userData.role = 'engraved-horse-flowing-tail';
  tailPivot.add(tail);
  animal.add(torso, face, tailPivot);
  const poseBody = animateSurface(torso, bodySkin);
  const poseTail = animateSurface(tail, tailSkin);

  const legRoots = [], legs = [];
  for (let i = 0; i < 4; ++i) {
    const front = i % 2 === 0;
    const geometry = bendingLimbGeometry(front ? 'horse-foreleg' : 'horse-hindleg', horseJoints);
    shade(geometry, (color, x, y, z) => {
      color.copy(chestnut).lerp(points, smoothstep(-y, 0.15, 0.59));
      if (i === 1) color.lerp(ivory, smoothstep(-y - 0.15 * x + 0.21 * z, 0.603, 0.644));
    });
    const leg = new THREE.Mesh(geometry, [coat, horn]);
    leg.userData.role = front ? 'horse-foreleg-forearm-knee-cannon-pastern-and-hoof'
      : 'horse-hind-leg-gaskin-hock-cannon-pastern-and-hoof';
    const root = new THREE.Group();
    root.userData.role = front ? 'horse-elbow-pivot' : 'horse-stifle-pivot';
    root.add(leg);
    animal.add(root);
    legRoots.push(root);
    legs.push(leg);
  }

  function pose(state) {
    const { bodyX, bodyY, bodyZ, bodyTilt, neckAngle, gaitPhase } = state;
    animal.position.set(bodyX, bodyY, bodyZ);
    animal.rotation.z = bodyTilt;
    face.rotation.z = neckAngle;
    face.position.set(0.53, -0.18, 0).applyEuler(face.rotation);
    face.position.x -= 0.53;
    face.position.y += 0.18;
    const blink = smoothstep(Math.cos(gaitPhase / 4 - 2), 0.996, 1);
    for (const eye of eyes) eye.scale.y = 0.016 - 0.014 * blink;
    tailPivot.rotation.z = state.tailAngle;
    poseBody(state);
    poseTail(state);
    for (const leg of state.legStates) {
      const root = legRoots[leg.index];
      root.position.set(leg.rootX, leg.rootY, (leg.index < 2 ? 0.17 : -0.17) - bodyZ);
      root.rotation.z = leg.upperAngle;
      legs[leg.index].geometry.userData.setBend(leg.lowerAngle, leg.pasternAngle);
    }
  }

  return { pose, animal, torso, eyes, face, legRoots, legs, tailPivot, tail };
}

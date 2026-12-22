import * as THREE from 'three';
import { bendingLimbGeometry, figureGeometry, figureMeshInfo } from './figure-meshes.js';
import { makeGripFist } from './hauling-hand.js';
import { matte } from './primitives.js';

const Z_AXIS = new THREE.Vector3(0, 0, 1);

function cloth(color) {
  const material = matte(color, { metalness: 0, roughness: 0.88 });
  material.vertexColors = true;
  return material;
}

// A sequence of rings sharing vertices along the seam, closed by a fan
// at each end. The sleeve uses the same topology as the upright sections.
function ringSurface(rows, sides) {
  const geometry = new THREE.BufferGeometry();
  const count = rows * sides;
  const index = [];
  for (let i = 0; i < sides; ++i) {
    const next = (i + 1) % sides;
    for (let j = 0; j < count - sides; j += sides) {
      const a = j + i, b = j + next;
      index.push(a, b, a + sides, b, b + sides, a + sides);
    }
    index.push(count, next, i, count + 1, count - sides + i, count - sides + next);
  }
  geometry.setIndex(index);
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array((count + 2) * 3), 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array((count + 2) * 3).fill(1), 3));
  return geometry;
}

// Rows describe height, depth, breadth, fore-aft centre and fabric shade.
// The hem is cut up slightly in front to let the high knee pass under it.
function garment(rows, material, role, { folds = 0, tilt = 0, hem = false } = {}) {
  const sides = 48;
  const geometry = ringSurface(rows.length, sides);
  const { position, color } = geometry.attributes;
  for (const [j, [y, rx, rz, centre = 0, shade = 1]] of rows.entries()) {
    for (let i = 0; i < sides; ++i) {
      const angle = i * 2 * Math.PI / sides;
      const c = Math.cos(angle), s = Math.sin(angle);
      const ripple = folds * (Math.sin(angle * 7 - y * 2) + 0.6 * Math.cos(angle * 10 + y));
      const x = centre + c * rx * (1 + ripple);
      const lift = hem ? 0.065 * Math.min(0, c) ** 2 * THREE.MathUtils.smoothstep(-y, -0.16, 0.12) : 0;
      position.setXYZ(j * sides + i, x, y + tilt * x + lift, -s * rz * (1 + ripple));
      const brightness = shade * (1 + ripple * 2);
      color.setXYZ(j * sides + i, brightness, brightness, brightness);
    }
    if (j === 0 || j === rows.length - 1) {
      position.setXYZ(rows.length * sides + Number(j !== 0), centre, y + tilt * centre, 0);
    }
  }
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.userData.role = role;
  return mesh;
}

function jacket(material) {
  // Full through the shoulder blades, drawn in at the waist, then draped
  // over a gathered trouser seat. The turned collar and hem are integral.
  return garment([
    [-0.173, 0.16, 0.235, 0.016, 0.54],
    [-0.171, 0.192, 0.268, 0.016, 0.54],
    [-0.162, 0.204, 0.278, 0.016, 0.72],
    [-0.134, 0.205, 0.279, 0.016, 0.81],
    [-0.123, 0.198, 0.273, 0.016, 0.64],
    [-0.098, 0.202, 0.274, 0.015],
    [-0.032, 0.193, 0.26, 0.012],
    [0.06, 0.183, 0.249, 0.006],
    [0.16, 0.184, 0.256],
    [0.26, 0.198, 0.273, -0.007],
    [0.36, 0.212, 0.292, -0.009],
    [0.46, 0.221, 0.313, -0.005],
    [0.53, 0.217, 0.333],
    [0.58, 0.204, 0.334, 0.004],
    [0.62, 0.18, 0.308, 0.006],
    [0.655, 0.147, 0.23],
    [0.676, 0.117, 0.143, -0.009, 0.76],
    [0.683, 0.125, 0.149, -0.009, 0.52],
    [0.722, 0.118, 0.137, -0.01, 0.67],
    [0.73, 0.115, 0.133, -0.01, 0.76],
    [0.734, 0.086, 0.095, -0.01, 0.54],
  ], material, 'person-jacket-torso-seen-from-behind', { folds: 0.017, hem: true });
}

function trouserSeat(material) {
  return garment([
    [-0.451, 0.05, 0.12, 0.028],
    [-0.434, 0.107, 0.183, 0.024],
    [-0.402, 0.155, 0.226, 0.022],
    [-0.368, 0.182, 0.25, 0.02],
    [-0.327, 0.197, 0.27, 0.019],
    [-0.27, 0.201, 0.28, 0.019],
    [-0.202, 0.192, 0.267, 0.015],
    [-0.137, 0.182, 0.25, 0.01],
    [-0.075, 0.168, 0.228],
    [-0.053, 0.144, 0.205],
  ], material, 'person-trouser-seat-joining-hips');
}

// Smooth sections through the nape, jaw, cheeks and brow. Form the nose
// on the same surface so its bridge blends into the forehead in profile.
function face(skin) {
  const sections = [
    // height, front x, back x, half breadth, bridge projection
    [0.664, -0.073, 0.076, 0.075],
    [0.742, -0.077, 0.081, 0.079],
    [0.772, -0.089, 0.084, 0.083],
    [0.784, -0.135, 0.088, 0.089],
    [0.793, -0.15, 0.095, 0.095],
    [0.806, -0.16, 0.108, 0.104],
    [0.824, -0.165, 0.125, 0.116],
    [0.839, -0.165, 0.14, 0.124],
    [0.854, -0.17, 0.151, 0.132],
    [0.866, -0.169, 0.159, 0.137],
    [0.876, -0.166, 0.164, 0.14, 0.004],
    [0.883, -0.165, 0.168, 0.143, 0.024],
    [0.889, -0.164, 0.17, 0.145, 0.036],
    [0.897, -0.163, 0.172, 0.147, 0.04],
    [0.909, -0.162, 0.173, 0.15, 0.034],
    [0.922, -0.161, 0.174, 0.151, 0.025],
    [0.936, -0.16, 0.175, 0.153, 0.019],
    [0.95, -0.162, 0.176, 0.155, 0.011],
    [0.964, -0.166, 0.175, 0.156, 0.004],
    [0.977, -0.165, 0.174, 0.156],
    [0.994, -0.162, 0.171, 0.155],
    [1.022, -0.155, 0.163, 0.15],
    [1.055, -0.138, 0.144, 0.133],
    [1.101, -0.086, 0.105, 0.093],
  ];
  const sides = 80;
  const geometry = ringSurface(sections.length, sides);
  const { position, color } = geometry.attributes;
  const brown = new THREE.Color(0x493429), tint = new THREE.Color();
  for (const [j, [y, front, back, width, bridge = 0]] of sections.entries()) {
    for (let i = 0; i < sides; ++i) {
      const angle = 2 * Math.PI * i / sides;
      const c = Math.cos(angle), z = -Math.sin(angle) * width;
      const x = (front + back + (back - front) * c) / 2;
      // Soften the transition at the cheekbones, leaving the lip and
      // brow relief confined to the centre of the face.
      const cheek = c < 0 ? Math.sin(angle) ** 2 * Math.exp(-(((y - 0.895) / 0.05) ** 2)) : 0;
      const nose = c < 0 ? bridge * Math.exp(-(z * z) / 0.00064) : 0;
      const nape = THREE.MathUtils.smoothstep(y, 0.804, 0.826)
        * THREE.MathUtils.smoothstep(x, 0.006, 0.034);
      const temples = THREE.MathUtils.smoothstep(y, 0.94 - x * 0.6, 0.956 - x * 0.6);
      tint.copy(skin.color).lerp(brown, Math.max(nape, temples));
      position.setXYZ(j * sides + i, x - nose - 0.008 * cheek, y, z);
      color.setXYZ(j * sides + i, tint.r, tint.g, tint.b);
    }
  }
  position.setXYZ(sides * sections.length, 0, sections[0][0], 0);
  position.setXYZ(sides * sections.length + 1, 0, sections.at(-1)[0], 0);
  geometry.computeVertexNormals();
  const head = new THREE.Mesh(geometry, cloth(0xffffff));
  head.userData.role = 'person-head';
  return head;
}

function walkerHead(skin) {
  const head = face(skin);
  const hair = matte(0x493429, { roughness: 0.94 });
  const eyes = [];
  const eye = matte(0x30241d, { roughness: 0.8 });
  const mouth = matte(0x965740);
  function feature(material, x, y, z, rx, ry, rz, turn = 0) {
    const part = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), material);
    part.scale.set(rx, ry, rz);
    part.position.set(x, y, z);
    part.rotation.y = turn;
    head.add(part);
    return part;
  }
  for (const side of [-1, 1]) {
    feature(skin, -0.003, 0.918, side * 0.149, 0.034, 0.049, 0.023);
    eyes.push(feature(eye, -0.147, 0.935, side * 0.058, 0.004, 0.009, 0.014, side * 0.42));
    feature(hair, -0.152, 0.959, side * 0.058, 0.005, 0.0055, 0.028, side * 0.42);
  }
  feature(mouth, -0.168, 0.853, 0, 0.003, 0.003, 0.037);
  // The engraving has a round cloth cap with a broad turned band across
  // the brow, dipping toward the nape. Keep the silhouette close to the head.
  const cap = garment([
    [0.967, 0.152, 0.153, 0, 0.56],
    [0.97, 0.175, 0.168, 0, 0.63],
    [0.977, 0.18, 0.172, 0, 1.32],
    [1.01, 0.18, 0.172, 0, 1.32],
    [1.016, 0.174, 0.167, 0, 0.57],
    [1.022, 0.175, 0.166, 0, 0.82],
    [1.036, 0.183, 0.17, -0.004],
    [1.058, 0.184, 0.171, -0.008],
    [1.086, 0.176, 0.165, -0.012],
    [1.114, 0.16, 0.15, -0.016],
    [1.14, 0.136, 0.127, -0.02],
    [1.161, 0.102, 0.096, -0.021],
    [1.173, 0.066, 0.062, -0.022],
    [1.18, 0.028, 0.026, -0.022],
  ], cloth(0x374456), 'source-visible-person-cap', { tilt: -0.22, folds: 0.009 });
  return { head, cap, eyes };
}

// Solve the elbow on the intersection circle of two spheres. A fillet
// tangent to the upper arm and forearm keeps the sleeve smooth inside the
// bend as the shoulder travels and the fist stays closed around the rail.
function sleeve(side, wrist) {
  const upper = 0.376, fore = 0.369;
  const shoulder = new THREE.Vector3(), elbow = new THREE.Vector3();
  const axis = new THREE.Vector3(), outward = new THREE.Vector3();
  const start = new THREE.Vector3(), end = new THREE.Vector3(), centre = new THREE.Vector3();
  const normal = new THREE.Vector3(), inner = new THREE.Vector3(), radial = new THREE.Vector3();
  const point = new THREE.Vector3();
  const sides = 24, arcSteps = 12;
  // Fraction along the straight section (negative distances wrap the
  // shoulder cap), sleeve radius and cuff shading.
  const deltoid = [[-0.102, 0.024], [-0.087, 0.067], [-0.058, 0.093], [-0.022, 0.108],
    [0.08, 0.113], [0.32, 0.112], [0.59, 0.105], [0.8, 0.099], [1, 0.096]];
  const cuff = [[0.23, 0.093], [0.43, 0.087], [0.61, 0.08], [0.72, 0.074, 0.75],
    [0.75, 0.079, 0.58], [0.8, 0.081, 0.76], [0.98, 0.077, 0.78],
    [1.02, 0.072, 0.55], [1.04, 0.048, 0.54]];
  const rows = deltoid.length + arcSteps + cuff.length;
  const geometry = ringSurface(rows, sides);
  const { position, color } = geometry.attributes;
  position.setUsage(THREE.DynamicDrawUsage);
  const offsets = Array.from({ length: sides }, (_, i) => {
    const angle = i * Math.PI * 2 / sides;
    return [Math.cos(angle), Math.sin(angle)];
  });
  cuff.forEach(([, , shade = 1], j) => {
    const row = rows - cuff.length + j;
    for (let i = 0; i < sides; ++i) color.setXYZ(row * sides + i, shade, shade, shade);
  });
  let row;
  function ring(radius) {
    for (let i = 0; i < sides; ++i) {
      const [x, y] = offsets[i];
      point.copy(centre).addScaledVector(radial, x * radius).addScaledVector(normal, y * radius);
      position.setXYZ(row * sides + i, point.x, point.y, point.z);
    }
    if (row === 0 || row === rows - 1) {
      position.setXYZ(rows * sides + Number(row !== 0), centre.x, centre.y, centre.z);
    }
    ++row;
  }
  geometry.userData.reposed = { shoulder, elbow, wrist };
  geometry.userData.setShoulder = (target) => {
    shoulder.copy(target);
    const distance = axis.subVectors(wrist, shoulder).length();
    axis.normalize();
    const along = (upper ** 2 - fore ** 2 + distance ** 2) / (2 * distance);
    outward.set(0.14, -1, side * 0.79);
    outward.addScaledVector(axis, -outward.dot(axis)).normalize();
    elbow.copy(shoulder).addScaledVector(axis, along)
      .addScaledVector(outward, Math.sqrt(upper ** 2 - along ** 2));
    start.subVectors(elbow, shoulder).normalize();
    end.subVectors(wrist, elbow).normalize();
    normal.crossVectors(start, end).normalize();
    inner.crossVectors(normal, start);
    const angle = start.angleTo(end), radius = 0.119;
    const tangent = radius * Math.tan(angle / 2);
    row = 0;
    radial.copy(inner);
    for (const [u, r] of deltoid) {
      centre.copy(shoulder).addScaledVector(start, u < 0 ? u : (upper - tangent) * u);
      ring(r);
    }
    for (let j = 1; j <= arcSteps; ++j) {
      const u = j / arcSteps;
      radial.copy(inner).multiplyScalar(Math.cos(u * angle)).addScaledVector(start, -Math.sin(u * angle));
      centre.copy(elbow).addScaledVector(start, -tangent)
        .addScaledVector(inner, radius).addScaledVector(radial, -radius);
      ring(0.096 - 0.004 * Math.sin(u * Math.PI) ** 2);
    }
    for (const [u, r] of cuff) {
      centre.copy(elbow).addScaledVector(end, tangent + (fore - tangent) * u);
      ring(r);
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
  };
  return geometry;
}

function walkerArm(side, rail, skin, fabric) {
  const hand = new THREE.Vector3(rail.x, rail.y, side * rail.halfSpan);
  const fist = makeGripFist(rail.radius + 0.004, 0.75, skin);
  fist.position.copy(hand);
  fist.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(
    new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0), new THREE.Vector3(1, 0, 0)))
    .premultiply(new THREE.Quaternion().setFromAxisAngle(Z_AXIS, Math.PI / 4));
  if (side > 0) fist.scale.x *= -1;
  fist.userData.role = 'person-hand-gripping-rail';
  const wrist = fist.localToWorld(new THREE.Vector3(...figureMeshInfo('rail-grip').wrist));
  const arm = new THREE.Mesh(sleeve(side, wrist), fabric);
  arm.add(fist);
  arm.userData.side = side;
  arm.userData.hand = hand;
  arm.userData.role = 'person-arm-holding-fixed-safety-rail';
  return arm;
}

function trouserLeg(kneeDepth) {
  const colors = [];
  const geometry = bendingLimbGeometry('man-leg', {
    kneeDepth, filletRadius: 0.115,
    transform(position) {
      for (let i = 0; i < position.length; i += 3) {
        const y = position[i + 1];
        const scale = 1 + 0.34 * THREE.MathUtils.smoothstep(y, -0.79, -0.19)
          + 0.12 * THREE.MathUtils.smoothstep(y, -1.38, -0.94);
        position[i] *= scale;
        position[i + 2] *= scale;
        // Brown's trouser stripes travel with the fabric through the bend.
        const angle = Math.atan2(position[i + 2], position[i]);
        const stripes = THREE.MathUtils.smoothstep(-y, 0.09, 0.29);
        const shade = (1 + stripes * (0.18 * Math.cos(8 * angle) - 0.09)) * (y < -1.37 ? 0.73 : 1);
        colors.push(shade, shade, shade);
      }
    },
  });
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

function shoeGeometry() {
  const colors = [];
  const geometry = figureGeometry('man-shoe', (position) => {
    for (let i = 0; i < position.length; i += 3) {
      position[i] = THREE.MathUtils.clamp(position[i], -0.14, 0.14);
      position[i + 1] = THREE.MathUtils.clamp(position[i + 1], -0.05, 0.1);
      position[i + 2] = THREE.MathUtils.clamp(position[i + 2], -0.055, 0.055);
      const y = position[i + 1];
      const shade = y < -0.026 ? 0.35 : y < -0.018 ? 1.63 : 1;
      colors.push(shade, shade, shade);
    }
  });
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

export function makeTreadmillWalker(person, gait, rail, hipDepth) {
  const skin = matte(0xdb9b72, { roughness: 0.82, metalness: 0 });
  const smock = cloth(0xcb5336), trousers = cloth(0x4a5b70), leather = cloth(0x4a352b);
  const torso = jacket(smock), seat = trouserSeat(trousers);
  const { head, cap, eyes } = walkerHead(skin);
  const arms = [-1, 1].map((side) => walkerArm(side, rail, skin, smock));
  person.add(torso, seat, head, cap, ...arms);
  const legRoots = [], kneePivots = [], legs = [], feet = [];
  for (let index = 0; index < 2; ++index) {
    const root = new THREE.Group(), knee = new THREE.Group();
    const leg = new THREE.Mesh(trouserLeg(gait.upperLength), trousers);
    const foot = new THREE.Mesh(shoeGeometry(), leather);
    root.userData.index = knee.userData.index = index;
    root.userData.role = 'person-hip-pivot';
    knee.userData.role = 'person-knee-pivot';
    knee.position.y = -gait.upperLength;
    leg.userData.role = 'person-trouser-leg-hip-knee-and-shin';
    foot.userData.role = 'person-foot-above-peripheral-step';
    knee.add(foot);
    root.add(leg, knee);
    person.add(root);
    legRoots.push(root);
    kneePivots.push(knee);
    legs.push(leg);
    feet.push(foot);
  }
  const sole = new THREE.Quaternion(), pivot = new THREE.Vector3(), shoulder = new THREE.Vector3();
  function pose(states) {
    for (const leg of states) {
      const i = leg.index, root = legRoots[i], knee = kneePivots[i], foot = feet[i];
      root.position.set(leg.hipX - gait.hipX, leg.hipY - gait.hipY - hipDepth, leg.hipZ);
      root.rotation.set(leg.lateralAngle, 0, leg.upperAngle, 'XZY');
      knee.rotation.z = leg.lowerAngle;
      legs[i].geometry.userData.setBend(leg.lowerAngle);
      // Undo the entire tilted chain before applying the board-relative
      // sole angle, so the loaded shoe stays flat and never slides sideways.
      foot.quaternion.copy(root.quaternion).multiply(knee.quaternion).invert()
        .multiply(sole.setFromAxisAngle(Z_AXIS, leg.soleAngle));
      foot.position.set(-0.035, -0.05, 0).applyQuaternion(foot.quaternion);
      foot.position.y -= gait.lowerLength;
    }
    const phase = states[0].phase;
    const left = legRoots[0].position, right = legRoots[1].position;
    pivot.lerpVectors(left, right, 0.5);
    seat.rotation.set(Math.atan2(right.y - left.y, left.z - right.z),
      Math.atan2(left.x - right.x, left.z - right.z), 0);
    seat.position.copy(pivot);
    seat.position.y += hipDepth;
    // Counter-turn the shoulders slightly against the pelvis. Incline
    // toward the grip and let the head follow with a smaller, delayed nod.
    torso.rotation.set(-0.036 * Math.sin(phase), -0.066 * Math.cos(phase - 0.2),
      0.093 + 0.025 * Math.sin(2 * phase - 0.4));
    torso.position.set(0, hipDepth, 0).applyQuaternion(torso.quaternion).add(pivot);
    pivot.set(0, 0.709, 0).applyQuaternion(torso.quaternion).add(torso.position);
    head.rotation.set(-0.023 * Math.sin(phase), -0.042 * Math.cos(phase - 0.4),
      0.207 + 0.032 * Math.sin(2 * phase - 0.92));
    head.position.set(0, -0.709, 0).applyQuaternion(head.quaternion).add(pivot);
    // Two brief blinks per turn, out of phase with the steps.
    const blink = THREE.MathUtils.smoothstep(Math.cos(phase * 4 / gait.treadCount - 0.5), 0.995, 1);
    for (const eye of eyes) eye.scale.y = 0.009 - 0.008 * blink;
    cap.position.copy(head.position);
    cap.quaternion.copy(head.quaternion);
    for (const arm of arms) {
      shoulder.set(0, 0.555, arm.userData.side * 0.274)
        .applyQuaternion(torso.quaternion).add(torso.position);
      arm.geometry.userData.setShoulder(shoulder);
    }
  }
  return { pose, parts: { arms, cap, head, torso, legs, legRoots, kneePivots, feet } };
}

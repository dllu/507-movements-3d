import * as THREE from 'three';
import {ring,plate,poly,sector,polygonClipping} from './finite-plate-geometry.js';
import {wheelBearings} from './water-wheel-solids.js';
import {
  PALETTE,
  markShadows,
  matte,
} from './primitives.js';
import {WaterSpray,WaterStream,ballisticPath,collectWaterStreams,guidedPath,joinPaths} from './water-stream.js';
import {wheelSpray} from './wheel-water.js';
import {waterVolumeMaterial} from './water-volume.js';

const FULL_TURN = Math.PI * 2;

function cylinderAlongZ(radius, length, material, segments = 32) {
  const cylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, length, segments),
    material,
  );
  cylinder.rotation.x = Math.PI / 2;
  return cylinder;
}

function smoothStep5(value) {
  const clamped = THREE.MathUtils.clamp(value, 0, 1);
  return THREE.MathUtils.clamp(
    clamped ** 3 * (clamped * (clamped * 6 - 15) + 10),
    0,
    1,
  );
}

function arcPoints(radius, startAngle, endAngle, z, count = 64) {
  return Array.from({ length: count + 1 }, (_, index) => {
    const angle = THREE.MathUtils.lerp(
      startAngle,
      endAngle,
      index / count,
    );
    return new THREE.Vector3(
      radius * Math.cos(angle),
      radius * Math.sin(angle),
      z,
    );
  });
}

function makeTube(points, radius, material, role) {
  const curve = new THREE.CatmullRomCurve3(
    points,
    false,
    'centripetal',
  );
  const tube = new THREE.Mesh(
    new THREE.TubeGeometry(curve, points.length * 3, radius, 9, false),
    material,
  );
  tube.userData.role = role;
  return tube;
}


// Bucket partition (Brown's dotted bent boards): polar corners (radius,
// angle ahead of the partition's root), measured on the plate.
const PARTITION = [[2.02, 0], [2.33, 0.06], [2.62, 0.30]];
const PARTITION_HALF_THICKNESS = 0.03;
function partitionCenterline(rootAngle = 0) {
  return PARTITION.map(([r, a]) => new THREE.Vector2(r * Math.cos(rootAngle + a), r * Math.sin(rootAngle + a)));
}
// Offset a polyline sideways by `d` (left of travel positive), mitred.
function offsetPolyline(points, d) {
  return points.map((p, i) => {
    const prev = points[Math.max(0, i - 1)], next = points[Math.min(points.length - 1, i + 1)];
    const n0 = i > 0 ? new THREE.Vector2(-(p.y - prev.y), p.x - prev.x).normalize() : null;
    const n1 = i < points.length - 1 ? new THREE.Vector2(-(next.y - p.y), next.x - p.x).normalize() : null;
    if (!n0) return p.clone().addScaledVector(n1, d);
    if (!n1) return p.clone().addScaledVector(n0, d);
    const m = n0.clone().add(n1).normalize();
    return p.clone().addScaledVector(m, d / Math.max(0.3, m.dot(n0)));
  });
}
function bucketPartitionOutline() {
  const line = partitionCenterline(0);
  const left = offsetPolyline(line, PARTITION_HALF_THICKNESS);
  const right = offsetPolyline(line, -PARTITION_HALF_THICKNESS);
  // The root runs along the board's slant to the sole ring's face (r 2.02),
  // so the board stands on the ring without overlapping it.
  for (const face of [left, right]) {
    const d = face[1].clone().sub(face[0]).normalize();
    const pd = face[0].dot(d), c = face[0].lengthSq() - 2.02 * 2.02;
    face[0].addScaledVector(d, -(pd - Math.sqrt(Math.max(0, pd * pd - c))));
  }
  return [...right, ...left.reverse()].map(p => [p.x, p.y]);
}

// Clip the two faces of the falling sheet to the first moving boundary
// they meet. Every divider is a true axial extrusion, so this is a 2D
// intersection along each edge of the ballistic section. A lip can
// intercept one face while the other is still pouring into the pocket.
function movingImpact(feed, spray) {
  const {position, uv} = feed.geometry.attributes;
  const source = position.clone(), texture = uv.clone();
  const ring = feed.ringSize, last = feed.path.points.length - 1;
  const corners = bucketPartitionOutline();
  const ends = [0, 4].map(side => {
    const edges = feed.path.points.map((_, i) => new THREE.Vector2(
      source.getX(i * ring + side), source.getY(i * ring + side)));
    return {edges, side, hit: last};
  });

  function intersect(ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    for (const end of ends) {
      const {edges} = end;
      for (let i = 16; i < end.hit; i++) {
        const p = edges[i], q = edges[i + 1];
        if (q.y > ay && q.y > by || p.y < ay && p.y < by) continue;
        const x = q.x - p.x, y = q.y - p.y;
        const cross = x * dy - y * dx;
        if (Math.abs(cross) < 1e-10) continue;
        const t = ((ax - p.x) * dy - (ay - p.y) * dx) / cross;
        const s = ((ax - p.x) * y - (ay - p.y) * x) / cross;
        if (t >= 0 && t <= 1 && s >= 0 && s <= 1) end.hit = Math.min(end.hit, i + t);
      }
    }
  }
  return (buckets, parts) => {
    for (const end of ends) end.hit = last;
    for (const [i, {worldAngle, center}] of buckets.entries()) {
      if (center.x < -.1 || center.y < -.5) continue;
      const c = Math.cos(worldAngle), s = Math.sin(worldAngle);
      for (const [j, [x, y]] of corners.entries()) {
        const [u, v] = corners[(j + 1) % corners.length];
        intersect(c * x - s * y, s * x + c * y, c * u - s * v, s * u + c * v);
      }
      const body = parts[i].waterBody;
      if (!body.visible) continue;
      const p = body.geometry.attributes.position;
      for (let j = 0; j < body.geometry.drawRange.count; j += 3) {
        if (p.getZ(j) > 0 && p.getZ(j + 1) > 0 && p.getZ(j + 2) > 0) {
          for (let k = 0; k < 3; k++) {
            const a = j + k, b = j + (k + 1) % 3;
            intersect(p.getX(a) + center.x, p.getY(a) + center.y,
              p.getX(b) + center.x, p.getY(b) + center.y);
          }
        }
      }
    }
    // The sole is the backstop if the jet reaches an empty cavity.
    for (let i = 0; i < 64; i++) {
      const a = i * Math.PI / 128, b = (i + 1) * Math.PI / 128;
      intersect(2.02 * Math.cos(a), 2.02 * Math.sin(a), 2.02 * Math.cos(b), 2.02 * Math.sin(b));
    }
    position.copyArray(source.array);
    uv.copyArray(texture.array);
    for (const {side, hit} of ends) {
      const at = Math.floor(hit), t = hit - at;
      for (let j = -1; j <= 2; j++) {
        const offset = (side + j + ring) % ring, a = at * ring + offset;
        for (let i = at + 1; i <= last; i++) {
          const k = i * ring + offset;
          position.setXYZ(k, THREE.MathUtils.lerp(source.getX(a), source.getX(a + ring), t),
            THREE.MathUtils.lerp(source.getY(a), source.getY(a + ring), t),
            THREE.MathUtils.lerp(source.getZ(a), source.getZ(a + ring), t));
          uv.setY(k, THREE.MathUtils.lerp(texture.getY(a), texture.getY(a + ring), t));
        }
      }
    }
    const nearest = ends[0].hit < ends[1].hit ? ends[0] : ends[1];
    spray.origin.fromBufferAttribute(position, last * ring + nearest.side).setZ(0);
    position.needsUpdate = uv.needsUpdate = true;
  };
}

// Water held in the pocket between two bent partitions, clipped by a level
// surface that never rises above the lower lip tip (the pocket's spill
// point). Reuses the mesh's buffers.
const CELL_CLEARANCE = 0.012;
function bentCellWaterGeometry() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 240), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(3 * 240), 3));
  return g;
}
function updateBentCellWater(mesh, {lowerRoot, upperRoot, fill, origin, width}) {
  const inset = PARTITION_HALF_THICKNESS + CELL_CLEARANCE;
  const upper = offsetPolyline(partitionCenterline(upperRoot), -inset);
  const lower = offsetPolyline(partitionCenterline(lowerRoot), inset);
  const sole = 2.02 + CELL_CLEARANCE;
  // Where each offset board face (its first, slanted run) meets the sole.
  const onSole = (line) => {
    const d = line[1].clone().sub(line[0]).normalize();
    const pd = line[0].dot(d), c = line[0].lengthSq() - sole * sole;
    return line[0].clone().addScaledVector(d, -pd + Math.sqrt(Math.max(0, pd * pd - c)));
  };
  lower[0] = onSole(lower);
  upper[0] = onSole(upper);
  const outline = [];
  const steps = 6;
  const a0 = Math.atan2(lower[0].y, lower[0].x);
  let a1 = Math.atan2(upper[0].y, upper[0].x);
  while (a1 < a0) a1 += Math.PI * 2;
  for (let i = 0; i <= steps; i += 1) {
    const a = a0 + (a1 - a0) * i / steps;
    outline.push(new THREE.Vector2(sole * Math.cos(a), sole * Math.sin(a)));
  }
  outline.push(upper[1], upper[2], lower[2], lower[1]);
  let minY = Infinity;
  for (const p of outline) minY = Math.min(minY, p.y);
  const spillY = Math.min(upper[2].y, lower[2].y);
  const level = minY + Math.max(0, Math.min(1, fill)) * Math.max(0, spillY - minY);
  const clipped = [];
  for (let i = 0; i < outline.length; i += 1) {
    const a = outline[i], b = outline[(i + 1) % outline.length];
    if (a.y <= level) clipped.push(a);
    if ((a.y < level && b.y > level) || (a.y > level && b.y < level)) {
      clipped.push(new THREE.Vector2(a.x + (b.x - a.x) * (level - a.y) / (b.y - a.y), level));
    }
  }
  const g = mesh.geometry, p = g.attributes.position;
  let count = 0;
  const vertex = (v, z) => { if (count < p.count) p.setXYZ(count++, v.x - origin.x, v.y - origin.y, z); };
  if (clipped.length >= 3 && level > minY + 1e-4) {
    // Counter-clockwise outline so the side walls wind outward.
    if (THREE.ShapeUtils.isClockWise(clipped)) clipped.reverse();
    const faces = THREE.ShapeUtils.triangulateShape(clipped, []);
    for (const face of faces) {
      const [i, j, k] = THREE.ShapeUtils.area(face.map(f => clipped[f])) >= 0 ? face : [face[0], face[2], face[1]];
      vertex(clipped[i], width / 2); vertex(clipped[j], width / 2); vertex(clipped[k], width / 2);
      vertex(clipped[i], -width / 2); vertex(clipped[k], -width / 2); vertex(clipped[j], -width / 2);
    }
    for (let i = 0; i < clipped.length; i += 1) {
      const a = clipped[i], b = clipped[(i + 1) % clipped.length];
      vertex(a, -width / 2); vertex(b, -width / 2); vertex(b, width / 2);
      vertex(a, -width / 2); vertex(b, width / 2); vertex(a, width / 2);
    }
  }
  // Park unused vertices on the water (or the pocket's lowest point) so the
  // body's bounds never reach back to its local origin.
  let rest = outline[0];
  for (const q of outline) if (q.y < rest.y) rest = q;
  const px = count ? p.getX(0) : rest.x - origin.x, py = count ? p.getY(0) : rest.y - origin.y, pz = count ? p.getZ(0) : 0;
  for (let i = count; i < p.count; i += 1) p.setXYZ(i, px, py, pz);
  p.needsUpdate = true; g.setDrawRange(0, count); g.computeVertexNormals(); g.computeBoundingSphere();
  mesh.visible = fill > .002; mesh.position.set(0, 0, 0); mesh.scale.set(1, 1, 1);
}

function overshotWaterWheel(movement) {
  const root = new THREE.Group();
  const cycleDuration = 6;
  const inputAngularSpeed = FULL_TURN / cycleDuration;
  const wheelRadius = 2.72;
  const bucketCenterRadius = 2.35;
  const bucketRadialDepth = 0.74;
  const bucketAxialWidth = 1.02;
  const bucketCount = 12;
  const spokeCount = 6;
  const hubRadius = 0.43;
  const shaftRadius = 0.22;
  const inletAngle = THREE.MathUtils.degToRad(67);
  const fillTravelAngle = THREE.MathUtils.degToRad(16);
  // The bent buckets spill over their lower lips from just below the
  // horizontal (Brown's falling water at the right) and are empty by about
  // 48 degrees below it, as their pocket geometry dictates.
  const drainStartTravelAngle = THREE.MathUtils.degToRad(72);
  const drainEndTravelAngle = THREE.MathUtils.degToRad(115);
  const sourcePoseBucketOffset = inletAngle;
  const gravity = 9.81;
  const cyclePeriod = cycleDuration;

  const waterFillAtWorldAngle = (worldAngle) => {
    const clockwiseTravel = THREE.MathUtils.euclideanModulo(
      inletAngle - worldAngle,
      FULL_TURN,
    );
    if (clockwiseTravel < fillTravelAngle) {
      return smoothStep5(clockwiseTravel / fillTravelAngle);
    }
    if (clockwiseTravel < drainStartTravelAngle) return 1;
    if (clockwiseTravel < drainEndTravelAngle) {
      return 1 - smoothStep5(
        (clockwiseTravel - drainStartTravelAngle)
          / (drainEndTravelAngle - drainStartTravelAngle),
      );
    }
    return 0;
  };

  const stateAtInputAngle = (
    inputAngle,
    inputSpeed = inputAngularSpeed,
    inputAcceleration = 0,
  ) => {
    const wheelAngle = -inputAngle;
    const wheelAngularSpeed = -inputSpeed;
    const wheelAngularAcceleration = -inputAcceleration;
    const buckets = [];
    let retainedWaterMassNormalized = 0;
    let gravityTorqueNormalized = 0;
    let retainedWaterPotentialNormalized = 0;
    for (let bucketIndex = 0; bucketIndex < bucketCount;
      bucketIndex += 1) {
      const localAngle = sourcePoseBucketOffset
        + bucketIndex * FULL_TURN / bucketCount;
      const worldAngle = localAngle + wheelAngle;
      const radial = new THREE.Vector3(
        Math.cos(worldAngle),
        Math.sin(worldAngle),
        0,
      );
      const tangent = new THREE.Vector3(-radial.y, radial.x, 0);
      const center = radial.clone().multiplyScalar(bucketCenterRadius);
      const centerVelocity = tangent.clone().multiplyScalar(
        bucketCenterRadius * wheelAngularSpeed,
      );
      const centerAcceleration = tangent.clone().multiplyScalar(
        bucketCenterRadius * wheelAngularAcceleration,
      ).addScaledVector(
        radial,
        -bucketCenterRadius * wheelAngularSpeed ** 2,
      );
      const waterFill = waterFillAtWorldAngle(worldAngle);
      const gravityTorque = -waterFill * gravity * center.x;
      retainedWaterMassNormalized += waterFill;
      gravityTorqueNormalized += gravityTorque;
      retainedWaterPotentialNormalized += waterFill * gravity * center.y;
      buckets.push({
        center,
        centerAcceleration,
        centerVelocity,
        gravityTorque,
        index: bucketIndex,
        localAngle,
        radial,
        tangent,
        waterFill,
        waterSurfaceWorldAngle: 0,
        worldAngle,
      });
    }
    const rimReferenceRadial = new THREE.Vector3(
      Math.cos(wheelAngle),
      Math.sin(wheelAngle),
      0,
    );
    const rimReferenceTangent = new THREE.Vector3(
      -rimReferenceRadial.y,
      rimReferenceRadial.x,
      0,
    );
    const rimReferencePoint = rimReferenceRadial.clone()
      .multiplyScalar(wheelRadius);
    const rimReferenceVelocity = rimReferenceTangent.clone()
      .multiplyScalar(wheelRadius * wheelAngularSpeed);
    const rimReferenceAcceleration = rimReferenceTangent.clone()
      .multiplyScalar(wheelRadius * wheelAngularAcceleration)
      .addScaledVector(
        rimReferenceRadial,
        -wheelRadius * wheelAngularSpeed ** 2,
      );
    return {
      buckets,
      gravityTorqueNormalized,
      inputAcceleration,
      inputAngle,
      inputSpeed,
      retainedWaterMassNormalized,
      retainedWaterPotentialNormalized,
      rimReferenceAcceleration,
      rimReferencePoint,
      rimReferenceVelocity,
      wheelAngle,
      wheelAngularAcceleration,
      wheelAngularSpeed,
    };
  };

  const stateAtTime = (time) => {
    const cycleTime = THREE.MathUtils.euclideanModulo(time, cycleDuration);
    return {
      ...stateAtInputAngle(inputAngularSpeed * cycleTime),
      cycleTime,
      phase: cycleTime / cycleDuration,
    };
  };

  const geometry = {
    bucketAxialWidth,
    bucketCenterRadius,
    bucketCount,
    bucketRadialDepth,
    cycleDuration,
    drainEndTravelAngle,
    drainStartTravelAngle,
    fillTravelAngle,
    gravity,
    hubRadius,
    inletAngle,
    inputAngularSpeed,
    shaftRadius,
    sourcePoseBucketOffset,
    spokeCount,
    wheelRadius,
  };

  const frameMaterial = matte(PALETTE.frame, {
    metalness: 0.22,
    roughness: 0.58,
  });
  const darkMaterial = matte(PALETTE.ink, {
    metalness: 0.30,
    roughness: 0.47,
  });
  const wheelMaterial = matte(PALETTE.driver, {
    metalness: 0.14,
    roughness: 0.55,
  });
  const bucketMaterial = matte(PALETTE.brass, {
    metalness: 0.20,
    roughness: 0.48,
  });
  const waterMaterial = waterVolumeMaterial({opacity: 0.58});
  waterMaterial.side = THREE.DoubleSide;
  const paleWaterMaterial = matte(0x70bfd0, {
    opacity: 0.46,
    roughness: 0.32,
    transparent: true,
  });
  const whiteMaterial = matte(PALETTE.white, { roughness: 0.42 });

  const rotor = new THREE.Group();
  rotor.userData.role =
    'clockwise-overshot-water-wheel-rotor-with-retaining-buckets';
  root.add(rotor);
  for (const face of [-1, 1]) {
    const z = face * bucketAxialWidth / 2;
    const outerRim = new THREE.Mesh(
      new THREE.TorusGeometry(wheelRadius, 0.105, 10, 96),
      wheelMaterial,
    );
    outerRim.position.z = z;
    outerRim.userData.role = face < 0
      ? 'rear-outer-wheel-rim'
      : 'front-outer-wheel-rim';
    const innerRim = new THREE.Mesh(
      new THREE.TorusGeometry(1.91, 0.075, 9, 96),
      wheelMaterial,
    );
    innerRim.position.z = z;
    innerRim.userData.role = face < 0
      ? 'rear-inner-wheel-rim'
      : 'front-inner-wheel-rim';
    rotor.add(outerRim, innerRim);
  }

  const innerDrum=new THREE.Mesh(ring(1.91,2.02,-.51,.51,256),wheelMaterial);innerDrum.userData.role='closed-inner-bucket-drum';rotor.add(innerDrum);
  const bucketCheeks=[];
  for(const side of[-1,1]){const material=wheelMaterial.clone();if(side>0){material.transparent=true;material.opacity=.24;material.depthWrite=false;}const cheek=new THREE.Mesh(ring(1.91,2.77,side<0?-.59:.51,side<0?-.51:.59,256),material);cheek.userData.role='bucket-side-cheek';rotor.add(cheek);bucketCheeks.push(cheek);}
  const hub = cylinderAlongZ(hubRadius, 1.26, wheelMaterial, 40);
  hub.position.z = 0;
  hub.userData.role = 'water-wheel-hub-fast-on-main-shaft';
  rotor.add(hub);
  for (let spokeIndex = 0; spokeIndex < spokeCount; spokeIndex += 1) {
    const angle = spokeIndex * FULL_TURN / spokeCount;
    const spoke = new THREE.Mesh(
      new THREE.BoxGeometry(1.96, 0.15, 0.26),
      wheelMaterial,
    );
    spoke.position.set(
      0.98 * Math.cos(angle),
      0.98 * Math.sin(angle),
      0,
    );
    spoke.rotation.z = angle;
    spoke.userData.role = `wheel-spoke-${spokeIndex + 1}-of-six`;
    rotor.add(spoke);
  }

  const bucketParts = [];
  for (let bucketIndex = 0; bucketIndex < bucketCount;
    bucketIndex += 1) {
    const localAngle = sourcePoseBucketOffset
      + bucketIndex * FULL_TURN / bucketCount;
    const bucket = new THREE.Group();
    bucket.position.set(
      bucketCenterRadius * Math.cos(localAngle),
      bucketCenterRadius * Math.sin(localAngle),
      0,
    );
    bucket.rotation.z = localAngle;
    bucket.userData.role =
      `overshot-retaining-bucket-${bucketIndex + 1}-of-twelve`;
    // Brown's buckets are bent boards: a short start rising from the sole
    // at a slant, then a long lip bent back toward the following bucket so
    // the pocket holds its water down the descending side.
    const divider = new THREE.Mesh(
      plate(poly(bucketPartitionOutline()), -bucketAxialWidth / 2, bucketAxialWidth / 2),
      bucketMaterial,
    );
    divider.geometry.translate(-bucketCenterRadius, 0, 0);
    divider.userData.role =
      `bent-slanted-partition-of-bucket-${bucketIndex + 1}`;
    bucket.add(divider);
    const hookedLip = null;
    rotor.add(bucket);

    const waterLoad = new THREE.Group();
    waterLoad.position.set(
      bucketCenterRadius * Math.cos(localAngle),
      bucketCenterRadius * Math.sin(localAngle),
      0,
    );
    waterLoad.userData.role =
      `gravity-level-water-load-in-bucket-${bucketIndex + 1}`;
    const waterBody = new THREE.Mesh(
      bentCellWaterGeometry(),
      waterMaterial,
    );
    waterBody.position.z = 0.02;
    waterBody.userData.role =
      `retained-water-body-${bucketIndex + 1}`;
    waterLoad.add(waterBody);
    rotor.add(waterLoad);
    bucketParts.push({
      bucket,
      divider,
      hookedLip,
      waterBody,
      waterLoad,
    });
  }
  const rotationMarker = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.09, 0.10),
    whiteMaterial,
  );
  rotationMarker.position.set(0.27, 0, 0.68);
  rotationMarker.userData.role = 'visible-clockwise-wheel-rotation-marker';
  rotationMarker.visible = false; // Brown draws no index on the wheel.
  rotor.add(rotationMarker);

  const shaft = cylinderAlongZ(shaftRadius, 1.70, darkMaterial, 36);
  shaft.position.z = 0;
  shaft.userData.role = 'main-water-wheel-shaft-in-fixed-bearings';
  root.add(shaft);
  const bearingParts=wheelBearings(root,shaft,frameMaterial,-3.85);
  // Pass 56: Brown's elevation is a section through the pit, so the near
  // side is cut away: the wheel's shaft ends at the hub in front and runs
  // back to the one far bearing on its pedestal and footing behind the race.
  for (const key of ['bearings', 'bearingPedestals']) {
    bearingParts[key] = bearingParts[key].filter((part) => {
      if (part.position.z < 0) return true;
      part.removeFromParent();part.geometry.dispose();return false;
    });
  }
  shaft.geometry.dispose();shaft.geometry=new THREE.CylinderGeometry(shaftRadius,shaftRadius,1.75,64);shaft.position.z=-0.225;
  const foundation = new THREE.Mesh(
    new THREE.BoxGeometry(1.00, 0.30, 0.60),
    frameMaterial,
  );
  foundation.position.set(0, -4.00, -0.94);
  foundation.userData.role = 'fixed-overshot-wheel-foundation';
  root.add(foundation);

  // Brown's headrace ends just right of the wheel's crown.
  const flumeLength = 4.575;
  // Pass 96: the headrace is one U-section extrusion (a 0.22 floor with 0.10
  // side walls standing 0.26 above it), so the feed water runs in a channel
  // rather than lying on a flat plank. The floor keeps the old plank's top.
  const flumeSection = new THREE.Shape([
    [-0.70, -0.11], [0.70, -0.11], [0.70, 0.37], [0.60, 0.37], [0.60, 0.11],
    [-0.60, 0.11], [-0.60, 0.37], [-0.70, 0.37],
  ].map(([u, v]) => new THREE.Vector2(u, v)));
  const flume = new THREE.Mesh(
    new THREE.ExtrudeGeometry(flumeSection, { depth: flumeLength, bevelEnabled: false, curveSegments: 1 })
      .translate(0, 0, -flumeLength / 2).rotateY(Math.PI / 2),
    frameMaterial,
  );
  flume.position.set(-4.275 + flumeLength / 2, 3.43, 0);
  flume.rotation.z = -0.045;
  flume.userData.role = 'fixed-top-feed-headrace-flume';
  root.add(flume);
  const flumeWater = new THREE.Mesh(
    new THREE.BoxGeometry(flumeLength - 0.3, 0.12, 1.02),
    paleWaterMaterial,
  );
  flumeWater.position.set(flume.position.x - 0.05, 3.54, 0.04);
  flumeWater.rotation.z = -0.045;
  flumeWater.userData.role = 'water-flowing-along-top-headrace';
  // The continuous feed stream below carries the headrace water now.
  flumeWater.visible = false;
  root.add(flumeWater);

  // Pass 69: the feed is ONE continuous swept body (water-stream.js): it runs
  // along the headrace, leaves its end with the channel speed and falls on a
  // projectile path into the bucket mouths just past the crown. The channel
  // speed is the one whose parabola lands at the filling position.
  flume.updateMatrix();
  const flumePoint = (x) => new THREE.Vector3(x, 0.11 + 0.058, 0).applyMatrix4(flume.matrix).setZ(0);
  const headStart = flumePoint(-flumeLength / 2);
  const lip = flumePoint(flumeLength / 2);
  const flumeDirection = lip.clone().sub(headStart).normalize();
  const mouthRadius = 2.62;
  const feedLanding = (speed) => ballisticPath({
    origin: lip, velocity: flumeDirection.clone().multiplyScalar(speed),
    stop: (point) => Math.hypot(point.x, point.y) <= mouthRadius, samples: 24,
  });
  const targetAngle = inletAngle - fillTravelAngle / 3;
  let lowSpeed = 0.05, highSpeed = 6;
  for (let i = 0; i < 40; i += 1) {
    const mid = (lowSpeed + highSpeed) / 2;
    const end = feedLanding(mid).points.at(-1);
    if (Math.atan2(end.y, end.x) > targetAngle) lowSpeed = mid; else highSpeed = mid;
  }
  const feedSpeed = (lowSpeed + highSpeed) / 2;
  const feedWater = new WaterStream(joinPaths(
    guidedPath([headStart, lip], {speed: feedSpeed, samples: 16}),
    ballisticPath({origin: lip, velocity: flumeDirection.clone().multiplyScalar(feedSpeed),
      endY: .10, samples: 56}),
  ), {
    rectangular: true, capEnd: false, width: 0.598, thickness: 0.055, widthAxis: new THREE.Vector3(0, 0, 1), widthExponent: 0.38,
    // Contract between the cheeks after the lip, conserving section area.
    section: (i, u, [a, b]) => {
      const width = THREE.MathUtils.lerp(a, .448, THREE.MathUtils.smoothstep(i, 16, 32));
      return [width, b * a / width];
    },
    foam: {start: .51, amount: .53}, cyclePeriod, streakRate: 0.9, opacity: 0.5,
  });
  feedWater.userData.role = 'continuous-top-fed-water-stream-onto-wheel';
  root.add(feedWater);
  const feedEnd = feedWater.path.points.at(-1);
  const feedSplash = new WaterSpray({
    origin: feedEnd, velocity: new THREE.Vector3(0.5, 0.9, 0), spread: 0.5, count: 16,
    lifetime: 0.3, radius: 0.03, cyclePeriod, seed: 430, originSpread: new THREE.Vector3(0, 0, 0.35),
  });
  feedSplash.userData.role = 'splash-where-feed-enters-buckets';
  root.add(feedSplash);
  const updateImpact = movingImpact(feedWater, feedSplash);
  // A falling streakline for each pouring lip. The lower partition is
  // one pitch ahead of the root. Each drop starts just over its tip
  // with the tip velocity at release plus outward runoff.
  const tailFloorY = -3.07;
  const pitch = FULL_TURN / bucketCount;
  const [tipRadius, tipAngle] = PARTITION.at(-1);
  const pourStart = THREE.MathUtils.degToRad(14);
  const pourEnd = THREE.MathUtils.degToRad(-42);
  const pourDuration = (pourStart - pourEnd) / inputAngularSpeed;
  const runoff = 1.55;
  const lipHeight = 0.066;
  const samples = 24;
  const sampleFall = (elapsed, age, point) => {
    const angle = pourStart - pitch + tipAngle - inputAngularSpeed * (elapsed - age);
    const x = tipRadius * Math.cos(angle), y = tipRadius * Math.sin(angle);
    const vx = inputAngularSpeed * y + runoff, vy = -inputAngularSpeed * x;
    point.set(x + age * vx, y + lipHeight + age * (vy - 0.5 * gravity * age), 0);
    return Math.hypot(vx, vy - gravity * age);
  };
  // A pour including its oldest drops lasts less than three pitches.
  // Three recycled sheets can therefore cover all twelve buckets.
  const sheets = Array.from({length: 3}, (_, index) => {
    const path = {
      points: Array.from({length: samples + 1}, (_, i) => new THREE.Vector3(0, -i / samples, 0)),
      speeds: new Float32Array(samples + 1).fill(1),
      times: new Float64Array(samples + 1),
      flows: new Float32Array(samples + 1),
    };
    const sheet = new WaterStream(path, {
      cyclePeriod, streakRate: 2.5, streakAcross: 6, opacity: 0.47,
      capEnd: false, radialSegments: 16, foam: {start: 0.58, amount: 0.45},
      section: (i) => {
        const strength = path.flows[i], age = path.times[i];
        return [0.42 * strength, (0.029 + 0.34 * age) * strength];
      },
    });
    sheet.userData.role = 'water-spilled-from-descending-buckets-falling-to-tail-floor';
    const splash = new WaterSpray({
      origin: new THREE.Vector3(), velocity: new THREE.Vector3(0.15, 1.25, 0),
      spread: 0.55, count: 23, lifetime: 0.18, radius: 0.038,
      cyclePeriod, seed: 431 + index, originSpread: new THREE.Vector3(0.12, 0, 0.35),
    });
    splash.userData.role = 'splash-of-spilled-water-on-tail-floor';
    root.add(sheet, splash, wheelSpray(sheet, {
      seed: 4300 + index, cyclePeriod, lifetime: 0.6, count: 55, radius: 0.028,
      spread: new THREE.Vector3(0.92, 0, 0.82), floor: tailFloorY,
    }));
    const end = path.points.at(-1);
    const update = (time) => {
      const elapsed = THREE.MathUtils.euclideanModulo(
        time - (sourcePoseBucketOffset + index * pitch - pourStart) / inputAngularSpeed,
        cycleDuration * 3 / bucketCount,
      );
      const first = Math.max(0, elapsed - pourDuration);
      sampleFall(elapsed, first, end);
      splash.visible = false;
      sheet.visible = end.y > tailFloorY && elapsed > 1e-5;
      if (!sheet.visible) return;
      // Height decreases monotonically with age. Clip exactly at the pit
      // floor or at the leading drop if the pour has only just begun.
      let last = elapsed;
      sampleFall(elapsed, last, end);
      if (end.y <= tailFloorY) {
        splash.visible = true;
        let lo = first;
        for (let k = 0; k < 20; ++k) {
          const mid = (lo + last) / 2;
          sampleFall(elapsed, mid, end);
          if (end.y > tailFloorY) lo = mid;
          else last = mid;
        }
      }
      for (let i = 0; i <= samples; ++i) {
        const age = first + (last - first) * i / samples;
        const progress = (elapsed - age) / pourDuration;
        path.times[i] = age;
        path.speeds[i] = sampleFall(elapsed, age, path.points[i]);
        path.flows[i] = Math.max(0.001, smoothStep5(progress / 0.22) * smoothStep5((1 - progress) / 0.65));
      }
      if (splash.visible) {
        end.y = tailFloorY;
        splash.origin.copy(end).y += 0.02;
        splash.radius = 0.038 * path.flows[samples];
      }
      sheet.setPath(path);
      if (!splash.visible) return;
      // Shear the last sections to land flat against the floor. Clamping
      // the vertices made a second, coplanar patch on the masonry.
      const p = sheet.geometry.attributes.position;
      for (let i = 0; i <= samples; i++) {
        const y = path.points[i].y;
        const flatten = 1 - THREE.MathUtils.smoothstep(y, tailFloorY, tailFloorY + .4);
        for (let j = 0; j < sheet.ringSize; j++) {
          const k = i * sheet.ringSize + j;
          p.setY(k, THREE.MathUtils.lerp(p.getY(k), y, flatten));
        }
      }
    };
    return {sheet, splash, update};
  });
  const {sheet: dischargeWater, splash: tailSplash} = sheets[0];
  const updateWater = collectWaterStreams(root);
  const feedPathPoints = feedWater.path.points;
  const feedCurve = new THREE.CatmullRomCurve3(feedPathPoints.filter((_, i) => i % 4 === 0), false, 'centripetal');
  const droplets = [];
  for (let dropletIndex = 0; dropletIndex < 7; dropletIndex += 1) {
    const droplet = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 18, 12),
      paleWaterMaterial,
    );
    droplet.userData.role = `falling-feed-water-droplet-${dropletIndex + 1}`;
    root.add(droplet);
    droplets.push(droplet);
  }

  const tailrace = makeTube(
    [
      new THREE.Vector3(0.25, -3.03, 0.08),
      new THREE.Vector3(1.35, -3.18, 0.08),
      new THREE.Vector3(2.70, -3.31, 0.08),
      new THREE.Vector3(4.05, -3.30, 0.08),
    ],
    0.19,
    waterMaterial,
    'bottom-tailrace-carrying-discharged-water-away',
  );
  // The plate shows the spent water falling on the pit floor, not a pipe.
  tailrace.visible = false;
  root.add(tailrace);
  const masonryRace = makeTube(
    arcPoints(3.18, THREE.MathUtils.degToRad(188),
      THREE.MathUtils.degToRad(342), -0.56, 80),
    0.16,
    frameMaterial,
    'fixed-curved-masonry-wheel-race',
  );
  // Brown's wheel pit: a hatched masonry breast falling straight from the
  // headrace, curving close round the lower left of the wheel and running
  // out as the tail floor to the right.
  {
    const inner = 3.07, outer = 3.67, top = 3.32, floorEnd = 3.9;
    const arc = (radius, from, to, count = 96) => Array.from({length: count + 1},
      (_, i) => { const a = from + (to - from) * i / count; return [radius * Math.cos(a), radius * Math.sin(a)]; });
    const outline = [[-inner, top], ...arc(inner, Math.PI, 1.5 * Math.PI), [floorEnd, -inner],
      [floorEnd, -outer], ...arc(outer, 1.5 * Math.PI, Math.PI), [-outer, top]];
    masonryRace.geometry.dispose();
    masonryRace.geometry = plate(poly(outline), -0.75, 0.75);
  }
  root.add(masonryRace);

  const update = (time) => {
    const state = stateAtTime(time);
    rotor.rotation.z = state.wheelAngle;
    for (const sheet of sheets) sheet.update(time);
    for (let bucketIndex = 0; bucketIndex < bucketCount;
      bucketIndex += 1) {
      const bucketState = state.buckets[bucketIndex];
      const parts = bucketParts[bucketIndex];
      parts.waterLoad.rotation.z = -state.wheelAngle;
      updateBentCellWater(parts.waterBody, {lowerRoot: bucketState.worldAngle - FULL_TURN / bucketCount,
        upperRoot: bucketState.worldAngle,
        // Once filled, the sinking spill lip itself sets the volume. Taking
        // the normalized torque load off a second time would open an air gap.
        fill: bucketState.waterFill > 0.002
          && THREE.MathUtils.euclideanModulo(inletAngle - bucketState.worldAngle, FULL_TURN) > fillTravelAngle
          ? 1 : bucketState.waterFill,
        origin: bucketState.center, width: .96});
    }
    updateImpact(state.buckets, bucketParts);
    updateWater(time);
    const flowPhase = THREE.MathUtils.euclideanModulo(
      time / 0.82,
      1,
    );
    for (let dropletIndex = 0; dropletIndex < droplets.length;
      dropletIndex += 1) {
      const progress = THREE.MathUtils.euclideanModulo(
        flowPhase + dropletIndex / droplets.length,
        1,
      );
      droplets[dropletIndex].position.copy(feedCurve.getPoint(progress));
      const endFade = Math.min(progress / 0.08, (1 - progress) / 0.08, 1);
      droplets[dropletIndex].scale.setScalar(0.45 + 0.55 * endFade);
    }
  };

  const sourceState = stateAtInputAngle(0);
  root.userData = {
    animationTiming: {
      authoredCyclePeriod: cycleDuration,
      targetCycleDuration: 6,
    },
    archetype:
      'overshot-water-wheel-with-top-fed-retaining-buckets-weighting-clockwise-descending-side',
    blocks: {
      innerDrum,
      bucketCheeks,
      ...bearingParts,
      bucketGroups: bucketParts.map(({ bucket }) => bucket),
      bucketWaterBodies: bucketParts.map(({ waterBody }) => waterBody),
      bucketWaterLoads: bucketParts.map(({ waterLoad }) => waterLoad),
      dischargeWater,
      dischargeSheets: sheets.map(({sheet}) => sheet),
      feedSplash,
      feedWater,
      tailSplash,
      flume,
      flumeWater,
      foundation,
      hub,
      masonryRace,
      rotationMarker,
      rotor,
      shaft,
      tailrace,
    },
    degreesOfFreedom: {
      bucketWaterFillIndependent: false,
      independentPrescribedInputs: 1,
      operatingDegreesOfFreedom: 1,
      wheelRotationIndependent: true,
    },
    dynamics: {
      bucketFillModel:
        'Each wheel-fixed bucket receives a smooth fill ramp beneath the stationary top flume, retains its load down the descending side, and drains smoothly near the bottom. Water surfaces remain horizontal in world space.',
      fluidPressureViscositySplashLeakageImpactBearingFrictionWheelInertiaGeneratorLoadAndSpeedResponseModeled:
        false,
      gravityTorqueDiagnostic:
        'The displayed normalized torque is the exact moment of each prescribed bucket water weight about the shaft; wheel speed remains prescribed rather than dynamically integrated.',
    },
    fidelity: 'authored',
    geometry,
    mechanism:
      'A fixed elevated headrace delivers water over the crown into retaining buckets fixed around the wheel rim. The filled buckets remain on the right-hand descending side, so their weight produces clockwise torque about the shaft. Each load drains before rising on the left, and the discharged water leaves through the bottom tailrace. All buckets, rims, spokes, hub, and the visible rotation marker are one rigid rotor; only the water surfaces counter-rotate locally to remain level under gravity.',
    motion: {
      bucketPitch: FULL_TURN / bucketCount,
      cycleDuration,
      inputAngularSpeed,
      wheelDirection: 'clockwise',
      wheelRevolutionsPerCycle: 1,
    },
    sourceAnimation: {
      available: false,
      officialCanvasModelPresent: false,
      officialPageMarksAnimationUnavailable: true,
      reason:
        'The official Movement 430 page provides Brown’s single static engraving and two-word caption but contains no Canvas construction or source timing.',
      sourcePrescribedAbsoluteTiming: false,
    },
    sourcePose: {
      buckets: sourceState.buckets.map((bucket) => ({
        center: bucket.center.clone(),
        waterFill: bucket.waterFill,
        worldAngle: bucket.worldAngle,
      })),
      gravityTorqueNormalized: sourceState.gravityTorqueNormalized,
      wheelAngle: sourceState.wheelAngle,
    },
    sourceReference: {
      brownPlate430: {
        approximateBucketCount: 12,
        approximateOuterWheelRadiusPixels: 166,
        imageHeight: 525,
        imageWidth: 525,
        measurementUncertaintyPixels: 15,
        shaftApproximateCenterPixels: [315, 293],
        topFlumeOutletApproximatePixels: [357, 119],
      },
      constructionEvidence: {
        explicitInBrownDescription: [
          'the mechanism is an overshot water-wheel',
        ],
        engravingEvidence:
          'Brown’s engraving shows an elevated left-to-right headrace discharging above the wheel, bucket pockets around the rim, six spokes, a clockwise/downward arrow on the right, retained water on the descending side, a close masonry race, and bottom discharge.',
        reconstructionDisclosure:
          'Brown gives no dimensions, bucket count, bucket profile, width, flow rate, head, speed, materials, efficiency, losses, bearing friction, wheel inertia, or load. Twelve equal buckets, dimensions, smooth fill/hold/drain schedule, water amount, colors, axial construction, and six-second demonstration cycle are independently engineered; the overshot topology, top feed, gravity-loaded descending side, clockwise direction, six visible spokes, and bottom tailrace are source-grounded.',
      },
      officialPage: movement.sourceUrl,
      plate: 'Brown 1868, Movement 430',
    },
    stateAtInputAngle,
    stateAtTime,
    transmission: {
      bucketAttachment:
        'bucketWorldAngle=bucketLocalAngle+wheelAngle',
      gravityTorque:
        'tau_z=sum(-waterFill*g*bucketCenter.x)',
      waterLevelConstraint:
        'waterLoadWorldAngle=wheelAngle+waterLoadLocalAngle=0',
    },
    update,
    waterFillAtWorldAngle,
  };
  root.userData.cameraFitBounds = new THREE.Box3(
    new THREE.Vector3(-4.30, -4.16, -1.08),
    new THREE.Vector3(4.30, 3.72, 1.48),
  );
  root.userData.cameraDistanceScale = 1.03;
  root.userData.cameraDirection = new THREE.Vector3(5.1, 3.8, 12.0);
  root.userData.groundFloorY = -4.16;
  root.userData.hideGround=true;
  root.userData.solidReview={qualification:'Finite supports and water-path geometry; water is a prescribed visual envelope. No free-surface flow, sealing, energy balance or speed response is solved.'};
  root.traverse(object=>{for(const material of object.material?[].concat(object.material):[])material.fog=false;});
  root.userData.minimumDisplayCycleSeconds = cycleDuration;
  markShadows(root);
  foundation.receiveShadow = true;
  update(0);
  return {
    cameraDirection: root.userData.cameraDirection,
    root,
    update,
  };
}

export function createAuthoredOvershotWaterWheelMovement(movement) {
  if (movement.id !== 430) return null;
  return overshotWaterWheel(movement);
}

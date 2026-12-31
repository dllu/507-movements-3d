import * as THREE from 'three';
import { PALETTE, makeShaft, matte } from './primitives.js';
import { plate, circle, ring } from './finite-plate-geometry.js';
import { leafPlateGeometry } from './leaf-plate-geometry.js';
import { bentPlateLeaf } from './bent-plate-leaf.js';
import { cam240, pixel240, scale240, springAnchor240, stops240 } from './ratchet-stop-240-contact.js';
import { sampleHinges } from './hinge-motion.js';
import motion from './baked/ratchet-stop-240-paths.js';

const zero = new THREE.Vector2();
const names = ['hookGravityStop', 'straightGravityStop', 'springPawlStop'];
const anchorBore = 5 * scale240;

function addCurve(points, a, b, c) {
  const curve = new THREE.CubicBezierCurve(points.at(-1), pixel240(...a), pixel240(...b), c.isVector2 ? c : pixel240(...c));
  points.push(...curve.getPoints(20).slice(1));
}

// The pierced lower end is fixed. The upper run can slide under the heel
// of C. Bend the return between them without changing any interval length.
function makeSpring({pivot, outline}) {
  const rest = [pixel240(296, 430.5)];
  addCurve(rest, [316, 426], [358, 424], [358, 405]);
  addCurve(rest, [358, 396], [351, 392], [336, 392]);
  addCurve(rest, [309, 392], [275, 407.25], [242, 407.25]);
  const end = rest.length - 1;
  rest.push(pixel240(197, 407.25));
  const half = 2.25 * scale240;
  const sections = rest.map((p,i) => {
    const tangent = rest[Math.min(i+1, rest.length-1)].clone().sub(rest[Math.max(0,i-1)]).normalize();
    const normal = i >= end ? new THREE.Vector2(0,-1) : new THREE.Vector2(-tangent.y,tangent.x);
    return [1,-1].map(sign => p.clone().addScaledVector(normal, half*sign).toArray());
  });
  const top = sections.map(pair => pair[0]), bottom = sections.map(pair => pair[1]).reverse();
  const stock = [new THREE.Vector2(...bottom.at(-1))];
  addCurve(stock, [270, 438], [263, 495], [211, 480]);
  addCurve(stock, [207, 479], [207, 477], [211, 476]);
  addCurve(stock, [238, 463], [237, 444], [252, 440]);
  addCurve(stock, [265, 436], [279, 432], new THREE.Vector2(...top[0]));
  const flange = stock.map(p => p.toArray()), hole = circle(springAnchor240.toArray(), anchorBore, 64);
  const shell = [[ [...top, ...bottom, ...flange.slice(1,-1)], hole ]];
  const geometry = leafPlateGeometry(shell, sections, [[flange, hole]], -.09, .09);
  const mesh = new THREE.Mesh(geometry, matte(PALETTE.muted, {metalness: .32}));
  mesh.userData.role = 'folded-leaf-spring';
  const leaf = bentPlateLeaf(geometry, rest, 0, end, zero, half + 1e-6);
  // Support the actual faceted heel, including the left end of its flat
  // if the contact solver lets the catch settle a little past horizontal.
  const seat = pixel240(202,405).sub(pivot);
  const heel = outline.filter(p => p.x >= seat.x);
  return {
    mesh, centerline: leaf.line, halfThickness: half,
    update(angle) {
      const s = Math.sin(angle), c = Math.cos(angle);
      let h = Infinity;
      for (const p of heel) h = Math.min(h, s*p.x + c*p.y);
      // Leave one Float32 rounding allowance between the two surfaces.
      leaf.update(0, h - seat.y - 2e-7);
    },
  };
}

export function makeStops240(movement, wheel) {
  const root = new THREE.Group(), data = root.userData;
  const { body, rotor, hub, profilePoints, teeth, toothPitch, boreRadius, rootRadius, outerRadius } = wheel.userData;
  const stops = stops240(profilePoints), cyclePeriod = motion.at(-1)[0];
  const blocks = { wheel, wheelBody: body };
  function pin(point, bore, role, length = .22) {
    const shaft = makeShaft({radius: bore - .004, length});
    shaft.position.set(point.x, point.y, 0);
    shaft.userData.role = role;
    root.add(shaft);
    return shaft;
  }
  wheel.userData.role = 'ratchet-wheel';
  hub.geometry.dispose();
  hub.geometry = ring(.2, boreRadius, -.18, .18, 128);
  hub.material.color.copy(body.material.color).multiplyScalar(.71);
  blocks.wheelShaft = pin(zero, .2, 'wheel-shaft', .4);
  root.add(wheel);

  const parts = stops.map(({key, index, pivot, outline}) => {
    const name = names[index], group = new THREE.Group();
    group.position.set(pivot.x, pivot.y, 0);
    group.userData.role = key;
    const bore = 6 * scale240;
    const profile = [[outline.map(p => p.toArray()), circle([0,0], bore, 64)]];
    const color = [PALETTE.driver, PALETTE.accent, PALETTE.brass][index];
    const mesh = new THREE.Mesh(plate(profile, -.09, .09), matte(color));
    mesh.userData.role = key + '-body';
    group.add(mesh);
    root.add(group);
    blocks[name] = group;
    blocks[name + 'Body'] = mesh;
    blocks[name + 'Pivot'] = pin(pivot, bore, key + '-pivot');
    return {group, mesh};
  });
  const spring = makeSpring(stops[2]);
  root.add(spring.mesh);
  blocks.sSpring = spring.mesh;
  blocks.sSpringAnchorPin = pin(springAnchor240, anchorBore, 'spring-anchor');

  function stateAtTime(time) {
    const {q, v, cycleIndex, cyclePhase} = sampleHinges(motion, time);
    const wheelAngle = cycleIndex * toothPitch + q[0];
    return {
      cycleIndex, cyclePhase, wheelAngle, wheelAngularSpeed: v[0],
      pawls: stops.map(({key, arm, pivot}, i) => ({
        key, angleDelta: q[i+1], angularSpeed: v[i+1],
        nosePoint: arm.clone().rotateAround(zero, q[i+1]).add(pivot),
      })),
    };
  }
  function update(time) {
    const state = stateAtTime(time);
    rotor.rotation.z = state.wheelAngle;
    parts.forEach(({group}, i) => { group.rotation.z = state.pawls[i].angleDelta; });
    spring.update(state.pawls[2].angleDelta);
    data.kinematics = state;
  }

  data.blocks = blocks;
  data.archetype = 'three-alternative-hook-straight-gravity-and-spring-ratchet-stops';
  data.geometry = {
    cyclePeriod, toothCount: teeth, toothPitch, localProfilePoints: profilePoints,
    wheelRootRadius: rootRadius, wheelOuterRadius: outerRadius, stopDefinitions: stops,
    springCam: cam240, springAnchor: springAnchor240,
  };
  data.sSpring240 = spring;
  data.workingParts = {stops: parts};
  data.stateAtTime = stateAtTime;
  data.stateAtCycleCoordinate = coordinate => stateAtTime(coordinate * cyclePeriod);
  data.simulationBackend = 'baked-mujoco';
  data.minimumDisplayCycleSeconds = 3;
  data.hideGround = true;
  data.cameraFitBounds = new THREE.Box3(new THREE.Vector3(-2.47,-3.57,-.22), new THREE.Vector3(3.95,2.13,.22));
  data.transmission = {
    alternativeCount: stops.length, alternativesSimultaneouslyLoaded: true,
    direction: 'counterclockwise-free-running-and-clockwise-locked',
    sourceIsComparisonPlate: true, wheelPitchesPerCycle: 1, cyclesPerTurn: teeth,
  };
  data.sourceAnimation = {
    available: false, independentlyReconstructed: true, sourceUrl: movement.sourceUrl,
    reason: 'The official Movement 240 page marks its animation unavailable.',
  };
  data.sourceReference = {
    sourceUrl: movement.sourceUrl, officialDescription: movement.description,
    primaryScan: {
      archiveIdentifier: 'fivehundredseven00browiala', descriptionPage: 61,
      edition: 21, illustrationPage: 60, publicationYear: 1908,
    },
    corroboratingClassification: {
      edition: 7, figure: 1023, forms: ['hook stop', 'straight gravity pawl', 'spring pawl'],
      publication: 'Mechanical Movements, Powers, Devices, and Appliances', publicationYear: 1901,
    },
    plate240: {
      imageHeight: 525, imageWidth: 525, inferredToothCount: teeth,
      rasterHookNose: new THREE.Vector2(139,140), rasterHookPivot: new THREE.Vector2(54,241),
      rasterStraightNose: new THREE.Vector2(271,129), rasterStraightPivot: new THREE.Vector2(476,144),
      rasterSpringNose: new THREE.Vector2(238,348), rasterSpringJoint: new THREE.Vector2(214,386),
      rasterSpringAnchor: new THREE.Vector2(255,455), rasterWheelCenter: new THREE.Vector2(214,234),
    },
  };
  data.reconstructionNote = 'The engraving compares three ways to prevent reverse motion. Here they ride together on a wheel with 20 evenly spaced, back-raked teeth. Gravity returns the upper stops. A folded spring bears under C as it turns on its pin. In the baked MuJoCo simulation the drive carries the wheel just past each step, then a reverse load seats the stops. The timing, load and spring stiffness are inferred. The leaf bends at constant length to follow C.';
  root.traverse(o => { if (o.isMesh) o.material.fog = false; });
  update(0);
  return {root, update};
}

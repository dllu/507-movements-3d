import { correctRunnerTreadParts, finishRunnerTread } from './treadwheel-working-parts.js';
import { treadmillLegState } from './treadmill-gait.js';
import * as THREE from 'three';
import {
  circle,
  plate,
  poly,
  polygonClipping,
} from './finite-plate-geometry.js';
import {
  PALETTE,
  markShadows,
  matte,
} from './primitives.js';
import { makeTreadmillWalker } from './treadmill-walker.js';

const FULL_TURN = Math.PI * 2;
const Z_AXIS = new THREE.Vector3(0, 0, 1);

function cylinderAlongZ(radius, length, material, segments = 32) {
  const cylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, length, segments),
    material,
  );
  cylinder.rotation.x = Math.PI / 2;
  return cylinder;
}

// Brown's walker is a tall, broad man climbing the drum's steps with an
// upright back, one leg straight and the other knee raised onto the next
// step, his hands on the rail in front of him.
const FIGURE_SCALE = 1.2;
const UPPER_LEG_LENGTH = 0.74;
const LOWER_LEG_LENGTH = 0.70;
const HIP_HALF_SPACING = 0.157;
// Pass 101: an upright stair climb. Near axle height the drum's side is a
// vertical ladder of shelves 0.67 apart (about half his leg), so any raised
// knee meets the shelf above and the hips had to hang 0.95 out from the
// feet, which read as sitting (p84-p99 searches). He now climbs the drum's
// upper quarter, where its descending face is a staircase: the boards are set
// 35 degrees off radial so their treads are level at 35 degrees above the
// axle, and he stands there with his hips 0.16 outboard of the mid-stance
// foot and over it as it leaves. The raised thigh is about level at
// touchdown and the stance knee is at about 25 degrees at lift-off: mean
// planted thigh 46 degrees from vertical, against 87. Treads tilt at most 13
// degrees under the sole. The cost is height: his hips stand 2.1 above the
// axle, where Brown draws them 0.75 (docs/p101-u5-review.md).
const HIP_OFFSET = { x: 1.46, y: 2.105 };
const BOARD_TILT = THREE.MathUtils.degToRad(-35);
const TOUCHDOWN_DEGREES = 48.37;
const STANCE_FRACTION = 0.52;
const FOOT_RADIAL = 0.07;
// Pass 101: the rail in the person frame (origin 0.27 * FIGURE_SCALE above
// the hips): at shoulder height, 0.45 in front of the chest's centre.
const RAIL_HEIGHT_IN_PERSON = 0.55;
const RAIL_REACH_IN_PERSON = -0.45;
// The plank's distance in front of the bearing standard.
const PLANK_STANDOFF = 0.25;

function externalPersonTreadmill(movement) {
  const root = new THREE.Group();

  const wheelCenter = new THREE.Vector3(-0.62, -0.23, 0);
  const wheelRadius = 1.62;
  const treadRadius = 1.50;
  const drumWidth = 2.32;
  const treadCount = 14;
  const treadPitch = FULL_TURN / treadCount;
  const wheelPeriod = 4;
  const wheelAngularSpeed = -FULL_TURN / wheelPeriod;
  // The boards' phase at the plate pose is chosen so that, as Brown draws
  // him, one leg is straight at the end of its stance while the other knee
  // is raised with its foot just set on a higher board.
  // Start one board later so the high knee is on the visible side.
  const wheelStartAngle = THREE.MathUtils.degToRad(-3.47) - treadPitch;
  const gaitCyclesPerWheelTurn = treadCount / 2;
  const gaitAngularSpeed = Math.abs(wheelAngularSpeed)
    * gaitCyclesPerWheelTurn;
  const personStationAngle = THREE.MathUtils.degToRad(35);
  const personStationPoint = wheelCenter.clone().add(new THREE.Vector3(
    Math.cos(personStationAngle) * treadRadius,
    Math.sin(personStationAngle) * treadRadius,
    0,
  ));
  const personRelativeClimbSpeed = treadRadius
    * Math.abs(wheelAngularSpeed);
  const personMass = 1.0;
  const gravity = 9.81;
  const personCenterOfMass = wheelCenter.clone().add(
    // Brown's man climbs on the descending side, centred across the drum's
    // width, behind the diagonal plank that stands at the wheel's face.
    // Pass 101: raised to the drum's upper quarter, where the boards form a
    // staircase, so he climbs upright (see HIP_OFFSET).
    new THREE.Vector3(HIP_OFFSET.x, HIP_OFFSET.y + 0.27 * FIGURE_SCALE, 0),
  );
  const personWeight = new THREE.Vector3(0, -personMass * gravity, 0);
  const personWeightTorque = personCenterOfMass.clone()
    .sub(wheelCenter).cross(personWeight).z;
  const outputPower = personWeightTorque * wheelAngularSpeed;
  const legPhaseOffsets = [0, Math.PI];
  const upperLegLength = UPPER_LEG_LENGTH;
  const lowerLegLength = LOWER_LEG_LENGTH;
  const gaitGeometry = { treadPitch, treadRadius, treadCount, wheelStartAngle,
    wheelPeriod, hipX: personCenterOfMass.x - wheelCenter.x,
    hipY: personCenterOfMass.y - wheelCenter.y - 0.27 * FIGURE_SCALE,
    upperLength: upperLegLength, lowerLength: lowerLegLength,
    touchdownAngle: THREE.MathUtils.degToRad(TOUCHDOWN_DEGREES),
    stanceFraction: STANCE_FRACTION, footRadial: FOOT_RADIAL,
    hipHalfSpacing: HIP_HALF_SPACING, boardTilt: BOARD_TILT };

  const stateAtTime = (time) => {
    const wheelTravel = wheelAngularSpeed * time;
    const wheelAngle = wheelStartAngle + wheelTravel;
    const wheelAngularVelocity = Z_AXIS.clone()
      .multiplyScalar(wheelAngularSpeed);
    const treadStates = Array.from({ length: treadCount }, (_, index) => {
      const angle = wheelAngle + index * treadPitch;
      const localCenter = new THREE.Vector3(
        Math.cos(angle) * treadRadius,
        Math.sin(angle) * treadRadius,
        0,
      );
      const center = wheelCenter.clone().add(localCenter);
      const velocity = new THREE.Vector3().crossVectors(
        wheelAngularVelocity,
        localCenter,
      );
      return { angle, center, index, localCenter, velocity };
    });
    const stationRadiusVector = personStationPoint.clone()
      .sub(wheelCenter);
    const surfaceVelocityAtPerson = new THREE.Vector3().crossVectors(
      wheelAngularVelocity,
      stationRadiusVector,
    );
    const relativeClimbVelocity = surfaceVelocityAtPerson.clone().negate();
    const gaitPhase = gaitAngularSpeed * time;
    const legStates = legPhaseOffsets.map((_, index) => treadmillLegState(time, index, gaitGeometry));
    return {
      gaitAngularSpeed,
      gaitPhase,
      legStates,
      netPersonWorldVelocity: surfaceVelocityAtPerson.clone()
        .add(relativeClimbVelocity),
      outputPower,
      personCenterOfMass: personCenterOfMass.clone(),
      personRelativeClimbSpeed,
      personWeight: personWeight.clone(),
      personWeightTorque,
      relativeClimbVelocity,
      surfaceVelocityAtPerson,
      treadPassingFrequency: treadCount / wheelPeriod,
      treads: treadStates,
      wheelAngle,
      wheelAngularSpeed,
      wheelTravel,
    };
  };

  const frameMaterial = matte(PALETTE.frame, {
    metalness: 0.20,
    roughness: 0.59,
  });
  const darkMaterial = matte(PALETTE.ink, {
    metalness: 0.24,
    roughness: 0.48,
  });
  const wheelMaterial = matte(PALETTE.driven, {
    metalness: 0.10,
    roughness: 0.61,
  });
  const treadMaterial = matte(PALETTE.brass, {
    metalness: 0.10,
    roughness: 0.67,
  });
  const whiteMaterial = matte(PALETTE.white, { roughness: 0.43 });

  const wheelRotor = new THREE.Group();
  wheelRotor.position.copy(wheelCenter);
  wheelRotor.userData.axis = Z_AXIS.clone();
  wheelRotor.userData.role =
    'broad-horizontal-axis-treadmill-drum-and-output-shaft';
  root.add(wheelRotor);
  const endRings = [];
  const endSpokes = [];
  for (const side of [-1, 1]) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(wheelRadius - 0.065, 0.065, 11, 84),
      wheelMaterial,
    );
    ring.position.z = side * drumWidth / 2;
    ring.userData.side = side;
    ring.userData.role = 'one-of-two-rigid-end-rings-of-treadmill-drum';
    endRings.push(ring);
    wheelRotor.add(ring);
    for (let index = 0; index < 4; index += 1) {
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(wheelRadius * 1.72, 0.075, 0.060),
        wheelMaterial,
      );
      spoke.position.z = side * drumWidth / 2;
      spoke.rotation.z = index * Math.PI / 4;
      spoke.userData.index = index;
      spoke.userData.side = side;
      spoke.userData.role = 'end-wheel-diameter-brace';
      endSpokes.push(spoke);
      wheelRotor.add(spoke);
    }
  }
  const treadBoards = [];
  const outerLugs = [];
  for (let index = 0; index < treadCount; index += 1) {
    const angle = index * treadPitch;
    const tread = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.105, drumWidth * 0.95),
      treadMaterial,
    );
    tread.position.set(
      Math.cos(angle) * treadRadius,
      Math.sin(angle) * treadRadius,
      0,
    );
    // Each board is turned 35 degrees off radial about its centre, so its
    // upper face is a level tread when it passes 35 degrees above the axle
    // on the descending side, where the man climbs.
    tread.rotation.z = angle + BOARD_TILT;
    tread.userData.index = index;
    tread.userData.role =
      'cross-width-peripheral-step-board-rigid-with-treadmill';
    treadBoards.push(tread);
    wheelRotor.add(tread);
    for (const side of [-1, 1]) {
      const lug = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.16, 0.16),
        wheelMaterial,
      );
      // The lug sits on its board's axis 0.15 out from the board's centre
      // (at the end ring's outer edge) and across the board.
      lug.position.set(
        Math.cos(angle) * treadRadius + 0.15 * Math.cos(angle + BOARD_TILT),
        Math.sin(angle) * treadRadius + 0.15 * Math.sin(angle + BOARD_TILT),
        side * drumWidth / 2,
      );
      lug.rotation.z = angle + BOARD_TILT + Math.PI / 2;
      lug.userData.index = index;
      lug.userData.side = side;
      lug.userData.role = 'end-ring-step-lug-at-one-tread-board';
      outerLugs.push(lug);
      wheelRotor.add(lug);
    }
  }
  const axle = cylinderAlongZ(0.13, drumWidth + 1.10,
    darkMaterial, 30);
  axle.userData.role = 'coaxial-output-shaft-rigid-with-treadmill-drum';
  wheelRotor.add(axle);
  const wheelIndex = new THREE.Mesh(
    new THREE.BoxGeometry(0.66, 0.060, 0.035),
    whiteMaterial,
  );
  wheelIndex.position.set(1.03, 0, drumWidth / 2 + 0.075);
  wheelIndex.userData.role =
    'white-index-showing-clockwise-treadmill-output-rotation';
  wheelRotor.add(wheelIndex);

  // Brown's near end shows a notched spur wheel on the axle, outboard of
  // the drum: a broad rim with round tooth spaces, a crossed pair of arms
  // and a hub, smaller than the tread circle.
  const gearRadius = 1.16;
  const gearNotchCount = 16;
  const gearNotchRadius = 0.105;
  const gearFaceZ = drumWidth / 2 + 0.14;
  const gearThickness = 0.10;
  const notches = Array.from({ length: gearNotchCount }, (_, index) => {
    const angle = (index + 0.5) * FULL_TURN / gearNotchCount;
    return poly(circle(
      [Math.cos(angle) * gearRadius, Math.sin(angle) * gearRadius],
      gearNotchRadius,
      48,
    ));
  });
  const gearWeb = polygonClipping.union(
    polygonClipping.difference(
      poly(circle([0, 0], gearRadius, 256)),
      poly(circle([0, 0], gearRadius * 0.70, 192)),
      ...notches,
    ),
    poly([[-0.84, -0.06], [0.84, -0.06], [0.84, 0.06], [-0.84, 0.06]]),
    poly([[-0.06, -0.84], [0.06, -0.84], [0.06, 0.84], [-0.06, 0.84]]),
    poly(circle([0, 0], 0.26, 96)),
  );
  const endGear = new THREE.Mesh(
    plate(
      polygonClipping.difference(gearWeb, poly(circle([0, 0], 0.13, 96))),
      gearFaceZ,
      gearFaceZ + gearThickness,
    ),
    wheelMaterial,
  );
  endGear.userData.role = 'source-visible-notched-spur-wheel-on-treadmill-axle';
  wheelRotor.add(endGear);

  const person = new THREE.Group();
  person.position.set(
    personCenterOfMass.x,
    personCenterOfMass.y,
    personCenterOfMass.z,
  );
  person.userData.fixedInWorld = true;
  person.userData.role =
    'world-stationary-person-stepping-up-descending-peripheral-boards';
  root.add(person);
  const railRadius = 0.055;
  const handRailY = personCenterOfMass.y + RAIL_HEIGHT_IN_PERSON;
  const handRailX = personCenterOfMass.x + RAIL_REACH_IN_PERSON;
  const walker = makeTreadmillWalker(person, gaitGeometry, {
    x: RAIL_REACH_IN_PERSON, y: RAIL_HEIGHT_IN_PERSON,
    halfSpan: 0.33 * FIGURE_SCALE, radius: railRadius,
  }, 0.27 * FIGURE_SCALE);

  const fixedFrame = new THREE.Group();
  fixedFrame.userData.fixed = true;
  fixedFrame.userData.role =
    'fixed-bearing-pedestal-diagonal-guard-and-handrail';
  root.add(fixedFrame);
  // Brown's bearing standard stands in front of the spur wheel: a flared
  // A-frame whose legs spread to a plank on the ground.
  const pedestalZ = gearFaceZ + gearThickness + 0.20;
  const pedestalFootY = -1.96 - wheelCenter.y;
  const pedestalTopY = -0.22;
  const rearPedestal = new THREE.Mesh(
    plate(
      polygonClipping.difference(
        poly([
          [-0.86, pedestalFootY],
          [0.86, pedestalFootY],
          [0.20, pedestalTopY],
          [-0.20, pedestalTopY],
        ]),
        poly([
          [-0.56, pedestalFootY - 0.01],
          [0.56, pedestalFootY - 0.01],
          [0.07, pedestalTopY - 0.52],
          [-0.07, pedestalTopY - 0.52],
        ]),
      ),
      -0.09,
      0.09,
    ),
    frameMaterial,
  );
  rearPedestal.position.set(wheelCenter.x, wheelCenter.y, pedestalZ);
  rearPedestal.userData.role = 'source-visible-end-bearing-pedestal';
  fixedFrame.add(rearPedestal);
  const bearing = cylinderAlongZ(0.23, 0.32, frameMaterial, 30);
  bearing.position.set(
    wheelCenter.x,
    wheelCenter.y,
    pedestalZ,
  );
  bearing.userData.role = 'fixed-treadmill-end-bearing';
  fixedFrame.add(bearing);
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(4.92, 0.18, 3.36),
    frameMaterial,
  );
  base.position.set(0.02, -2.05, 0);
  base.userData.role = 'fixed-treadmill-foundation';
  fixedFrame.add(base);
  const pedestalPlank = new THREE.Mesh(
    new THREE.BoxGeometry(2.30, 0.12, 0.46),
    frameMaterial,
  );
  pedestalPlank.position.set(wheelCenter.x, -2.02, pedestalZ);
  pedestalPlank.userData.role = 'source-visible-plank-under-bearing-standard';
  fixedFrame.add(pedestalPlank);
  // Pass 90: Brown's diagonal plank stands in the plane of the wheel's face,
  // in front of the spur wheel and its bearing standard. It leans at about
  // 24 degrees from the upright, rising up and to the left from its foot on
  // the ground right of the wheel, and its top end rises above the rail. The
  // rail the man holds runs along the drum's axis and passes through Brown's
  // drawn hole about a seventh of the way down the plank, so the plank
  // carries the rail's near end.
  const plankZ = gearFaceZ + gearThickness + 0.20 + PLANK_STANDOFF;
  const plankThickness = 0.10;
  const plankWidth = 0.26;
  const plankLean = THREE.MathUtils.degToRad(36);
  const plankFootY = -2.08;
  const plankDown = new THREE.Vector2(Math.sin(plankLean), -Math.cos(plankLean));
  const plankAcross = new THREE.Vector2(Math.cos(plankLean), Math.sin(plankLean));
  const holeCenter = new THREE.Vector2(handRailX, handRailY);
  const plankTop = holeCenter.clone().addScaledVector(plankDown, -0.6);
  const plankRun = (plankFootY - plankTop.y) / plankDown.y;
  const plankFoot = plankTop.clone().addScaledVector(plankDown, plankRun);
  const plankOutline = [
    plankTop.clone().addScaledVector(plankAcross, -plankWidth / 2),
    plankTop.clone().addScaledVector(plankAcross, plankWidth / 2),
    // The foot is cut level where it stands on the ground.
    new THREE.Vector2(
      plankFoot.x + plankWidth / 2 / Math.cos(plankLean),
      plankFootY,
    ),
    new THREE.Vector2(
      plankFoot.x - plankWidth / 2 / Math.cos(plankLean),
      plankFootY,
    ),
  ].map((point) => [point.x, point.y]);
  const diagonalGuard = new THREE.Mesh(
    plate(
      polygonClipping.difference(
        poly(plankOutline),
        // The rail's 32 facets meet this 64-sided bore at their vertices.
        poly(circle([holeCenter.x, holeCenter.y], railRadius, 64)),
      ),
      plankZ - plankThickness / 2,
      plankZ + plankThickness / 2,
    ),
    frameMaterial,
  );
  diagonalGuard.userData.role =
    'source-visible-fixed-diagonal-side-frame';
  diagonalGuard.userData.plane = {
    z: plankZ,
    thickness: plankThickness,
    width: plankWidth,
    leanFromUpright: plankLean,
    holeCenter: holeCenter.clone(),
    top: plankTop.clone(),
    foot: plankFoot.clone(),
  };
  fixedFrame.add(diagonalGuard);
  // The plank carries the rail on its own. The far end extends 0.30
  // beyond the hand and the near end stands 0.03 proud of the plank.
  const railPosts = [];
  const railNearZ = plankZ + plankThickness / 2 + 0.03;
  const railFarZ = -0.33 * FIGURE_SCALE - 0.30;
  const handRail = new THREE.Mesh(
    new THREE.CylinderGeometry(railRadius, railRadius, railNearZ - railFarZ, 32)
      .rotateX(Math.PI / 2)
      .translate(handRailX, handRailY, (railNearZ + railFarZ) / 2),
    darkMaterial,
  );
  handRail.userData.role = 'fixed-hand-rail-above-person-station';
  fixedFrame.add(handRail);

  const update = (time) => {
    const state = stateAtTime(time);
    wheelRotor.rotation.z = state.wheelAngle;
    walker.pose(state.legStates);
    root.userData.currentState = state;
    root.userData.weightDrive = {
      outputPower: state.outputPower,
      torque: state.personWeightTorque,
    };
  };

  root.userData = {
    archetype: movement.archetype,
    blocks: {
      ...walker.parts,
      axle,
      base,
      bearing,
      diagonalGuard,
      endGear,
      endRings,
      endSpokes,
      fixedFrame,
      handRail,
      outerLugs,
      pedestalPlank,
      person,
      railPosts,
      rearPedestal,
      treadBoards,
      wheelIndex,
      wheelRotor,
    },
    degreesOfFreedom: {
      independentPrescribedInputs: 1,
      input:
        'person stepping upward relative to the descending peripheral boards on the right side of the broad treadmill',
      note:
        'the end wheels, cross-width tread boards, and output axle are one rigid rotor; planted feet track individual boards and two-link legs follow the prescribed feet',
      storedEnergyStates: 0,
    },
    dynamics: {
      idealizations: [
        'rigid broad drum, output axle, end rings, and fourteen peripheral boards',
        'mean person station fixed, hips shifting over each planted board, with prescribed swing and two-link inverse kinematics for legs and rail-holding arms',
        'mean relative climb exactly cancels descending tread velocity',
        'constant person mass and gravitational field',
        'steady resisting load balances person-weight torque so wheel speed is uniform',
      ],
      sourceSpecifiesDimensionsTimingTreadCountPersonMassOrLoad: false,
      treatment:
        'Brown supplies the external stepping principle and historical uses but no dimensions, speed, tread count, person mass, or load; the broad drum and gait are engineered, while rigid tread motion, mean climb balance, gravity torque, and output power are analytic',
    },
    fidelity: 'authored',
    geometry: {
      drumWidth,
      gaitAngularSpeed,
      gaitCyclesPerWheelTurn,
      gaitGeometry,
      figureScale: FIGURE_SCALE,
      upperLegLength,
      lowerLegLength,
      legPhaseOffsets,
      personCenterOfMass,
      personStationAngle,
      personStationPoint,
      treadCount,
      treadPitch,
      treadRadius,
      wheelCenter,
      wheelPeriod,
      wheelRadius,
      wheelStartAngle,
    },
    mechanism:
      'one-person-steps-up-the-right-hand-descending-side-of-one-broad-horizontal-axis-treadmill-whose-fourteen-cross-width-peripheral-boards-end-rings-and-output-shaft-form-one-rigid-rotor',
    officialDescription: movement.description,
    sourceAnimation: {
      available: false,
      officialCanvasModelPresent: false,
      pageMarksAnimationUnavailable: true,
      sourcePrescribedTiming: false,
    },
    sourceReference: {
      brownPlate377: {
        diagonalFrameBottom: new THREE.Vector2(416, 500),
        diagonalFrameTop: new THREE.Vector2(230, 38),
        endWheelCenter: new THREE.Vector2(168, 278),
        endWheelLeft: new THREE.Vector2(45, 279),
        endWheelTop: new THREE.Vector2(169, 146),
        handRailY: 106,
        imageHeight: 525,
        imageWidth: 525,
        measurementUncertaintyPixels: 9,
        personHeadCenter: new THREE.Vector2(461, 89),
        personTorsoCenter: new THREE.Vector2(431, 215),
        treadFieldRight: 519,
      },
      constructionEvidence: {
        explicitInBrownDescription: [
          'people turn the treadmill by their weight while stepping on peripheral tread boards',
          'the machine was used for penal labor and grinding grain',
          'Brown attributes the invention to China',
          'the same principle was still used in China to raise irrigation water',
        ],
        engravingEvidence:
          'the plate shows a broad field of cross-width peripheral steps, one braced end wheel and output axle at left, one person standing externally on the right side, a fixed handrail, and a diagonal fixed side frame',
        reconstructionDisclosure:
          'drum depth, fourteen tread boards set 35 degrees off radial so they are level treads at the climbing station, end-ring structure, supports, colors, speed, person mass, and tread-indexed gait are engineered because Brown gives no values and the official page has no canvas animation; finite sole placement is prescribed, while balance and muscle/contact forces remain unqualified',
      },
      officialPage: 'https://507movements.com/mm_377.html',
      primaryScan: {
        archiveIdentifier: 'fivehundredseven00browiala',
        publicationYear: 1908,
      },
    },
    stateAtTime,
    timeline: {
      demonstrationPeriod: wheelPeriod,
      note:
        'one clockwise treadmill revolution returns fourteen peripheral boards and both end wheels to their starting pose and contains seven smooth closed gait cycles',
    },
    transmission: {
      meanNoDriftLaw:
        'the person climbing velocity relative to the wheel is equal and opposite to the descending tread velocity at the right-hand station',
      outputPower,
      outputTorque: personWeightTorque,
      personRelativeClimbSpeed,
      treadPassingFrequency: treadCount / wheelPeriod,
      weightTorqueLaw:
        'the right-of-axis person weight produces a negative Z torque, matching the clockwise wheel angular velocity and positive delivered power',
    },
  };

  correctRunnerTreadParts(root, 377);
  update(0);
  root.userData.cameraFitBounds = new THREE.Box3(
    new THREE.Vector3(-2.55, -2.25, -1.75),
    new THREE.Vector3(2.26, 3.40, 2.06),
  );
  root.userData.groundFloorY = -2.15;
  // A narrow field keeps the drum's boards and rail near-parallel, as the
  // plate draws them.
  root.userData.cameraFov = 20;
  markShadows(root);
  return {
    cameraDirection: new THREE.Vector3(5.6, 3.2, 8.8),
    root,
    update,
  };
}

export function createAuthoredPersonTreadmillMovement(movement) {
  if (movement.id !== 377) return null;
  return finishRunnerTread(externalPersonTreadmill(movement), 377);
}

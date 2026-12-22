import { sectorGeometry } from './variable-sector-parts.js';
import reliefContours from './generated-stepped-sector-relief.js';
import { boredLatheGeometry } from './bored-lathe-geometry.js';
import * as THREE from 'three';
import {
  PALETTE,
  markShadows,
  matte,
  setSpin,
} from './primitives.js';

const FULL_TURN = Math.PI * 2;
const QUARTER_TURN = Math.PI / 2;
const Z_AXIS = new THREE.Vector3(0, 0, 1);

function positiveModulo(value, modulus) {
  const remainder = value % modulus;
  if (remainder === 0) return 0;
  return remainder < 0 ? remainder + modulus : remainder;
}

function makeInvoluteSector({
  color,
  depth,
  equivalentTeeth,
  installedToothCenters,
  planeZ,
  pitchRadius,
  pressureAngle,
  relief,
  boreRadius,
  role,
  sectorEnd,
  sectorStart,
}) {
  const group = new THREE.Group();
  group.position.z = planeZ;
  group.userData.axis = Z_AXIS.clone();
  group.userData.role = role;

  const module = 2 * pitchRadius / equivalentTeeth;
  const addendum = module * 0.9;
  const dedendum = module * 1.375;
  const rootRadius = pitchRadius - dedendum;
  const outerRadius = pitchRadius + addendum;
  const transitionRadialClearance = module * 0.18;
  const relievedOuterRadius = pitchRadius - transitionRadialClearance;
  const hubRadius = 0.39;
  const baseRadius = pitchRadius * Math.cos(pressureAngle);
  const teeth = installedToothCenters.map((centerAngle, index) => {
    const transitionRelieved = !relief && (index === 0 || index === installedToothCenters.length - 1);
    return {
      centerAngle, index, pitchRadius, transitionRelieved,
      outerRadius: transitionRelieved ? relievedOuterRadius : outerRadius,
      toothProfile: transitionRelieved ? 'true-involute-transition-relieved' : 'true-involute',
    };
  });
  Object.assign(group.userData, {
    addendum, angularPitch: FULL_TURN / equivalentTeeth, baseRadius, boreRadius,
    dedendum, depth, equivalentTeeth, hubRadius, installedTeeth: teeth.length,
    involuteStartRadius: Math.max(rootRadius, baseRadius), module, outerRadius,
    pitchHalfToothAngle: Math.PI / (2 * equivalentTeeth) - 0.001 / pitchRadius,
    pitchRadius, planeZ, pressureAngle, relievedOuterRadius, rootRadius,
    sectorEnd, sectorStart, teeth, transitionRadialClearance,
    transitionTeeth: teeth.filter(t => t.transitionRelieved),
    workingTeeth: teeth.filter(t => !t.transitionRelieved),
    finiteProfile: relief ? 'offline-swept-transition-relief' : 'involute-with-relieved-ends',
  });
  const body = new THREE.Mesh(
    sectorGeometry(group.userData, relief),
    matte(color, { metalness: 0.13, roughness: 0.59 }),
  );
  body.userData.role = `${role}-bored-sector`;
  group.add(body);
  return group;
}

// Brown's round front collars have about twice the radius of the arbors.
function addHubCollars(root) {
  const blocks = root.userData.blocks;
  const { boreRadius, collarDepth, planeZs, sectorDepth } = root.userData.geometry;
  const collarSeatZ = Math.max(...planeZs) + sectorDepth / 2;
  const collars = [];
  for (const [assembly, sectors, role] of [
    [blocks.driverAssembly, blocks.driverSectors, 'uniform-input'],
    [blocks.outputAssembly, blocks.outputSectors, 'variable-output'],
  ]) {
    const material = sectors[0].children[0].material;
    const collar = new THREE.Mesh(
      boredLatheGeometry([
        { radial: 0.5, axial: -collarDepth / 2 },
        { radial: 0.5, axial: collarDepth / 2 },
      ], boreRadius, 96),
      material,
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.z = collarSeatZ + collarDepth / 2;
    collar.userData.role = `${role}-front-hub-collar`;
    assembly.userData.rotor.add(collar);
    collars.push(collar);
  }
  blocks.hubCollars = collars;
}

function makeRotorAssembly(position, role) {
  const assembly = new THREE.Group();
  const rotor = new THREE.Group();
  assembly.add(rotor);
  assembly.position.set(position.x, position.y, 0);
  assembly.userData.axis = Z_AXIS.clone();
  assembly.userData.role = role;
  assembly.userData.rotor = rotor;
  return assembly;
}

function steppedFourPlaneSectorGears(movement) {
  const root = new THREE.Group();

  // Brown's construction divides one uniform driver turn into four equal
  // 90-degree intervals. Each interval uses a different axially separated
  // pair of circular sectors. The inferred pitch radii all add to the same
  // four-unit shaft spacing and reproduce the four source key angles exactly.
  const centerDistance = 4;
  const driverCenter = new THREE.Vector2(0, centerDistance / 2);
  const outputCenter = new THREE.Vector2(0, -centerDistance / 2);
  const pressureAngle = THREE.MathUtils.degToRad(20);
  const sectorDepth = 0.22;
  const planeSpacing = sectorDepth + 0.03;
  // The caption leaves the axial order open. Stagger the pairs so every
  // change, including the last to the first, crosses at most two pitches.
  const planeZs = [-0.5, -1.5, 0.5, 1.5].map(i => i * planeSpacing);
  const collarDepth = 0.12;
  const shaftRadius = 0.25;
  const boreRadius = shaftRadius + 0.002;
  const outputKeyAngles = [
    0,
    -Math.PI / 6,
    -Math.PI / 2,
    -5 * Math.PI / 3,
    -FULL_TURN,
  ];
  const rawPairs = [
    {
      driverEquivalentTeeth: 24,
      driverPitchRadius: 1,
      driverSectorEnd: -Math.PI / 2,
      driverSectorStart: -Math.PI,
      name: 'small-driver-to-large-output',
      outputEquivalentTeeth: 72,
      outputPitchRadius: 3,
      outputSectorEnd: 2 * Math.PI / 3,
      outputSectorStart: Math.PI / 2,
    },
    {
      driverEquivalentTeeth: 40,
      driverPitchRadius: 1.6,
      driverSectorEnd: Math.PI,
      driverSectorStart: Math.PI / 2,
      name: 'first-medium-driver-to-medium-output',
      outputEquivalentTeeth: 60,
      outputPitchRadius: 2.4,
      outputSectorEnd: Math.PI,
      outputSectorStart: 2 * Math.PI / 3,
    },
    {
      driverEquivalentTeeth: 56,
      driverPitchRadius: 2.8,
      driverSectorEnd: Math.PI / 2,
      driverSectorStart: 0,
      name: 'large-driver-to-small-output',
      outputEquivalentTeeth: 24,
      outputPitchRadius: 1.2,
      outputSectorEnd: 13 * Math.PI / 6,
      outputSectorStart: Math.PI,
    },
    {
      driverEquivalentTeeth: 40,
      driverPitchRadius: 1.6,
      driverSectorEnd: 0,
      driverSectorStart: -Math.PI / 2,
      name: 'second-medium-driver-to-medium-output',
      outputEquivalentTeeth: 60,
      outputPitchRadius: 2.4,
      outputSectorEnd: Math.PI / 2,
      outputSectorStart: Math.PI / 6,
    },
  ];
  const pairDefinitions = rawPairs.map((pair, pairIndex) => {
    const driverAngularPitch = FULL_TURN / pair.driverEquivalentTeeth;
    const outputAngularPitch = FULL_TURN / pair.outputEquivalentTeeth;
    const driverPitchCount = Math.round(
      (pair.driverSectorEnd - pair.driverSectorStart) / driverAngularPitch,
    );
    const outputPitchCount = Math.round(
      (pair.outputSectorEnd - pair.outputSectorStart) / outputAngularPitch,
    );
    const driverToothCenters = Array.from(
      { length: driverPitchCount + 1 },
      (_, toothIndex) => pair.driverSectorStart
        + toothIndex * driverAngularPitch,
    );
    const outputToothCenters = Array.from(
      { length: outputPitchCount },
      (_, toothIndex) => pair.outputSectorStart
        + (toothIndex + 0.5) * outputAngularPitch,
    );
    return {
      ...pair,
      driverAngularPitch,
      driverInstalledTeeth: driverToothCenters.length,
      driverModule: 2 * pair.driverPitchRadius
        / pair.driverEquivalentTeeth,
      driverMountPhase: driverToothCenters[0],
      driverToothCenters,
      outputAngularPitch,
      outputInstalledTeeth: outputToothCenters.length,
      outputModule: 2 * pair.outputPitchRadius
        / pair.outputEquivalentTeeth,
      outputMountPhase: outputToothCenters[0],
      outputToothCenters,
      pairIndex,
      planeZ: planeZs[pairIndex],
      speedRatio: pair.driverPitchRadius / pair.outputPitchRadius,
      transitionReliefAngle: driverAngularPitch * 0.22,
    };
  });

  const driverAngularSpeed = 1;
  const driverCyclePeriod = FULL_TURN / driverAngularSpeed;
  const stateAtDriverTravel = (
    driverTravel,
    resolvedDriverAngularSpeed = driverAngularSpeed,
  ) => {
    const completedTurns = Math.floor(driverTravel / FULL_TURN);
    const wrappedDriverAngle = driverTravel - completedTurns * FULL_TURN;
    const activePairIndex = Math.min(
      3,
      Math.floor(wrappedDriverAngle / QUARTER_TURN),
    );
    const pair = pairDefinitions[activePairIndex];
    const intervalTravel = wrappedDriverAngle
      - activePairIndex * QUARTER_TURN;
    const outputAngle = -completedTurns * FULL_TURN
      + outputKeyAngles[activePairIndex]
      - pair.speedRatio * intervalTravel;
    const outputPerDriverAngle = -pair.speedRatio;
    const outputAngularSpeed = outputPerDriverAngle
      * resolvedDriverAngularSpeed;
    const driverContactRadius = new THREE.Vector2(
      0,
      -pair.driverPitchRadius,
    );
    const outputContactRadius = new THREE.Vector2(
      0,
      pair.outputPitchRadius,
    );
    const driverContactPoint = driverCenter.clone().add(
      driverContactRadius,
    );
    const outputContactPoint = outputCenter.clone().add(
      outputContactRadius,
    );
    const contactPoint = new THREE.Vector3(
      (driverContactPoint.x + outputContactPoint.x) / 2,
      (driverContactPoint.y + outputContactPoint.y) / 2,
      pair.planeZ,
    );
    const driverSurfaceVelocity = new THREE.Vector2(
      pair.driverPitchRadius * resolvedDriverAngularSpeed,
      0,
    );
    const outputSurfaceVelocity = new THREE.Vector2(
      -pair.outputPitchRadius * outputAngularSpeed,
      0,
    );
    const driverLocalContactAngle = -Math.PI / 2 - driverTravel;
    const outputLocalContactAngle = Math.PI / 2 - outputAngle;
    const driverPitchPhase = (
      driverLocalContactAngle - pair.driverMountPhase
    ) / pair.driverAngularPitch;
    const outputPitchPhase = (
      outputLocalContactAngle - pair.outputMountPhase
    ) / pair.outputAngularPitch;
    const meshPhaseSum = positiveModulo(
      driverPitchPhase + outputPitchPhase,
      1,
    );
    const transitionDistance = Math.min(
      intervalTravel,
      QUARTER_TURN - intervalTravel,
    );
    const transitionReliefActive = transitionDistance
      <= pair.transitionReliefAngle;
    return {
      activePairIndex,
      activePairName: pair.name,
      contactCenterError: driverContactPoint.distanceTo(outputContactPoint),
      contactPoint,
      completedTurns,
      driverAngle: driverTravel,
      driverAngularSpeed: resolvedDriverAngularSpeed,
      driverLocalContactAngle,
      driverPitchPhase,
      driverSurfaceVelocity,
      driverTravel,
      intervalTravel,
      meshPhaseError: Math.abs(meshPhaseSum - 0.5),
      meshPhaseSum,
      noSlipError: driverSurfaceVelocity.distanceTo(outputSurfaceVelocity),
      outputAngle,
      outputAngularSpeed,
      outputLocalContactAngle,
      outputPerDriverAngle,
      outputPitchPhase,
      outputSurfaceVelocity,
      pair,
      speedChangeBoundary: intervalTravel === 0,
      transitionDistance,
      transitionReliefActive,
      wrappedDriverAngle,
    };
  };
  const stateAtTime = (time) => stateAtDriverTravel(
    time * driverAngularSpeed,
    driverAngularSpeed,
  );

  const driverAssembly = makeRotorAssembly(
    driverCenter,
    'uniform-input-shaft-carrying-four-axially-separated-sectors',
  );
  const outputAssembly = makeRotorAssembly(
    outputCenter,
    'variable-speed-output-shaft-carrying-four-mating-sectors',
  );
  root.add(driverAssembly, outputAssembly);

  const driverSectors = [];
  const outputSectors = [];
  pairDefinitions.forEach((pair) => {
    const driverSector = makeInvoluteSector({
      color: PALETTE.driver,
      depth: sectorDepth,
      equivalentTeeth: pair.driverEquivalentTeeth,
      installedToothCenters: pair.driverToothCenters,
      planeZ: pair.planeZ,
      pitchRadius: pair.driverPitchRadius,
      pressureAngle,
      boreRadius,
      role: `${pair.name}-driver-sector-plane-${pair.pairIndex + 1}`,
      sectorEnd: pair.driverSectorEnd,
      sectorStart: pair.driverSectorStart,
    });
    const outputSector = makeInvoluteSector({
      color: PALETTE.driven,
      depth: sectorDepth,
      equivalentTeeth: pair.outputEquivalentTeeth,
      installedToothCenters: pair.outputToothCenters,
      planeZ: pair.planeZ,
      pitchRadius: pair.outputPitchRadius,
      pressureAngle,
      boreRadius,
      relief: reliefContours[pair.pairIndex],
      role: `${pair.name}-output-sector-plane-${pair.pairIndex + 1}`,
      sectorEnd: pair.outputSectorEnd,
      sectorStart: pair.outputSectorStart,
    });
    driverSectors.push(driverSector);
    outputSectors.push(outputSector);
    driverAssembly.userData.rotor.add(driverSector);
    outputAssembly.userData.rotor.add(outputSector);
  });

  const totalLayerWidth = Math.max(...planeZs) - Math.min(...planeZs) + sectorDepth;
  const shaftLength = totalLayerWidth + collarDepth + 0.04;
  function sectorShaft(center, role) {
    const shaft = makeRotorAssembly(center, role);
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(shaftRadius, shaftRadius, shaftLength, 96),
      matte(PALETTE.ink, { metalness: 0.28, roughness: 0.44 }),
    );
    rod.rotation.x = Math.PI / 2;
    shaft.userData.rotor.add(rod);
    shaft.userData.length = shaftLength;
    shaft.position.z = collarDepth / 2;
    root.add(shaft);
    return shaft;
  }
  const driverShaft = sectorShaft(driverCenter, 'uniform-input-shaft-through-all-four-planes');
  const outputShaft = sectorShaft(outputCenter, 'variable-output-shaft-through-all-four-planes');
  const contactMarkers = pairDefinitions.map((pair) => {
    const marker = new THREE.Object3D();
    marker.position.set(
      0,
      driverCenter.y - pair.driverPitchRadius,
      pair.planeZ + sectorDepth / 2 + 0.055,
    );
    marker.userData.pairIndex = pair.pairIndex;
    marker.userData.role = `${pair.name}-active-pitch-contact-marker`;
    root.add(marker);
    return marker;
  });

  const sourceState = stateAtDriverTravel(0);
  const closureState = stateAtDriverTravel(FULL_TURN);
  const canonicalTimes = Object.freeze({
    firstSpeedChange: driverCyclePeriod / 4,
    secondSpeedChange: driverCyclePeriod / 2,
    sourcePose: 0,
    thirdSpeedChange: driverCyclePeriod * 3 / 4,
    cycleClosure: driverCyclePeriod,
  });

  root.userData.archetype =
    'four-plane-stepped-sector-gears-variable-circular-motion';
  root.userData.blocks = {
    contactMarkers,
    driverAssembly,
    driverSectors,
    driverShaft,
    outputAssembly,
    outputSectors,
    outputShaft,
  };
  // The source is an elevation. Looking along the arbors keeps the radial
  // edges aligned without adding stock to mask the gaps between planes.
  root.userData.cameraFov = 6;
  root.userData.cameraFitBounds = new THREE.Box3(
    new THREE.Vector3(-3.3, -5.25, -1.08),
    new THREE.Vector3(3.3, 5.25, 1.08),
  );
  root.userData.canonicalTimes = canonicalTimes;
  root.userData.fidelity = 'authored';
  root.userData.geometry = {
    boreRadius,
    collarDepth,
    shaftRadius,
    centerDistance,
    driverCenter,
    outputCenter,
    outputKeyAngles,
    pairDefinitions,
    planeZs,
    pressureAngle,
    sectorDepth,
    totalLayerWidth,
  };
  root.userData.mechanism =
    'four-quarter-driver-sectors-mesh-with-four-separate-output-sectors';
  root.userData.sourceAnimation = {
    available: true,
    cyclesPerMinute: 15,
    independentlyReconstructed: true,
    sourceUrl: movement.sourceUrl,
  };
  root.userData.sourceReference = {
    officialDescription: movement.description,
    officialTransitionNote:
      'A few transition teeth must be altered to prevent collision and jamming.',
    plate223: {
      imageHeight: 525,
      imageWidth: 525,
      inferredDriverEquivalentTeeth: [24, 40, 56, 40],
      inferredDriverInstalledTeeth: [7, 11, 15, 11],
      inferredDriverPitchRadii: [1, 1.6, 2.8, 1.6],
      inferredOutputEquivalentTeeth: [72, 60, 24, 60],
      inferredOutputInstalledTeeth: [6, 10, 14, 10],
      inferredOutputPitchRadii: [3, 2.4, 1.2, 2.4],
      // Midpoints of the hatched shafts, contours 21 and 8.
      rasterDriverCenter: new THREE.Vector2(247, 178),
      rasterOutputCenter: new THREE.Vector2(245, 417),
    },
    sourceUrl: movement.sourceUrl,
  };
  root.userData.stateAtDriverTravel = stateAtDriverTravel;
  root.userData.stateAtTime = stateAtTime;
  root.userData.transmission = {
    driverAngularSpeed,
    driverCyclePeriod,
    driverTurnsPerCycle: 1,
    historicalTransitionInterferenceRemoved: true,
    outputSpeedRatioSequence: pairDefinitions.map(
      (pair) => -pair.speedRatio,
    ),
    outputTurnsPerDriverTurn: (
      closureState.outputAngle - sourceState.outputAngle
    ) / FULL_TURN,
    speedChangeCountPerCycle: 4,
    transitionMethod:
      'offline-swept-sector-end-relief-with-prescribed-speed-jumps',
    variableOutputSpeed: true,
  };

  const update = (time) => {
    const state = stateAtTime(time);
    setSpin(driverAssembly, state.driverAngle);
    setSpin(driverShaft, state.driverAngle);
    setSpin(outputAssembly, state.outputAngle);
    setSpin(outputShaft, state.outputAngle);
    contactMarkers.forEach((marker, pairIndex) => {
      // Brown draws no contact marker; keep it as a hidden pitch anchor.
      marker.userData.active = pairIndex === state.activePairIndex;
      marker.visible = false;
    });
    driverAssembly.userData.angularSpeed = state.driverAngularSpeed;
    driverShaft.userData.angularSpeed = state.driverAngularSpeed;
    outputAssembly.userData.angularSpeed = state.outputAngularSpeed;
    outputShaft.userData.angularSpeed = state.outputAngularSpeed;
    root.userData.contacts = {
      activePair: {
        centerError: state.contactCenterError,
        meshPhaseError: state.meshPhaseError,
        name: state.activePairName,
        noSlipError: state.noSlipError,
        pairIndex: state.activePairIndex,
        point: state.contactPoint,
        transitionReliefActive: state.transitionReliefActive,
      },
    };
    root.userData.kinematics = state;
  };
  update(0);
  addHubCollars(root);
  root.userData.hideGround = true;
  root.userData.minimumDisplayCycleSeconds = 12;
  root.userData.reconstructionNote = 'Four axially separated sector pairs give four output speed ratios. Relieved ends prevent sampled tooth collisions, but the ratio changes remain instantaneous prescribed handoffs. Brown’s animation also warns about these transitions, and continuous loaded engagement is not modeled.';
  root.traverse(object => { if (object.material) object.material.fog = false; });
  markShadows(root);
  return {
    root,
    update,
    cameraDirection: Z_AXIS.clone(),
  };
}

export function createAuthoredSteppedSectorGearMovement(movement) {
  if (movement.id === 223) return steppedFourPlaneSectorGears(movement);
  return null;
}

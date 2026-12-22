import { correctRunnerTreadParts, finishRunnerTread } from './treadwheel-working-parts.js';
import * as THREE from 'three';
import {
  PALETTE,
  markShadows,
  matte,
} from './primitives.js';
import { makeHorse } from './horse-figure.js';
import { horseOffsets, horseTreadCount, horseWalk } from './horse-walk.js';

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

function animalInteriorTreadwheel(movement) {
  const root = new THREE.Group();

  const wheelRadius = 2.05;
  const innerTreadRadius = 1.70;
  const wheelWidth = 1.16;
  const wheelPeriod = 4;
  const wheelAngularSpeed = FULL_TURN / wheelPeriod;
  // The plate's lattice stands about 24.5 degrees counterclockwise of square.
  const wheelStartAngle = THREE.MathUtils.degToRad(24.5);
  const latticeOffset = 0.40;
  const treadCount = horseTreadCount;
  const treadPitch = FULL_TURN / treadCount;
  const gaitCyclesPerWheelTurn = treadCount / 2;
  const gaitAngularSpeed = gaitCyclesPerWheelTurn * wheelAngularSpeed;
  const animalStationAngle = THREE.MathUtils.degToRad(-132);
  const animalStationPoint = new THREE.Vector3(
    Math.cos(animalStationAngle) * innerTreadRadius,
    Math.sin(animalStationAngle) * innerTreadRadius,
    0,
  );
  const animalRelativeClimbSpeed = innerTreadRadius * wheelAngularSpeed;
  const animalMass = 1.40;
  const gravity = 9.81;
  const animalCenterOfMass = new THREE.Vector3(-0.58, -0.60, 0);
  const animalWeight = new THREE.Vector3(0, -animalMass * gravity, 0);
  const animalWeightTorque = animalCenterOfMass.clone()
    .cross(animalWeight).z;
  const outputPower = animalWeightTorque * wheelAngularSpeed;
  const boardThickness = 0.085;
  const faceRadius = innerTreadRadius - boardThickness / 2;

  const stateAtTime = (time) => {
    const wheelTravel = wheelAngularSpeed * time;
    const wheelAngle = wheelStartAngle + wheelTravel;
    const wheelAngularVelocity = Z_AXIS.clone()
      .multiplyScalar(wheelAngularSpeed);
    const treadStates = Array.from({ length: treadCount }, (_, index) => {
      const angle = wheelAngle + index * treadPitch;
      const center = new THREE.Vector3(
        Math.cos(angle) * innerTreadRadius,
        Math.sin(angle) * innerTreadRadius,
        0,
      );
      const velocity = new THREE.Vector3().crossVectors(
        wheelAngularVelocity,
        center,
      );
      return { angle, center, index, velocity };
    });
    const surfaceVelocityAtAnimal = new THREE.Vector3().crossVectors(
      wheelAngularVelocity,
      animalStationPoint,
    );
    const relativeClimbVelocity = surfaceVelocityAtAnimal.clone().negate();
    const gaitPhase = gaitAngularSpeed * time;
    return {
      animalCenterOfMass: animalCenterOfMass.clone(),
      animalRelativeClimbSpeed,
      animalWeight: animalWeight.clone(),
      animalWeightTorque,
      gaitAngularSpeed,
      gaitPhase,
      ...horseWalk(gaitPhase, gaitAngularSpeed, wheelStartAngle, treadPitch, faceRadius),
      netAnimalWorldVelocity: surfaceVelocityAtAnimal.clone()
        .add(relativeClimbVelocity),
      outputPower,
      relativeClimbVelocity,
      surfaceVelocityAtAnimal,
      treadPassingFrequency: treadCount / wheelPeriod,
      treads: treadStates,
      wheelAngle,
      wheelAngularSpeed,
      wheelTravel,
    };
  };

  const frameMaterial = matte(PALETTE.frame, {
    metalness: 0.20,
    roughness: 0.58,
  });
  const darkMaterial = matte(PALETTE.ink, {
    metalness: 0.24,
    roughness: 0.48,
  });
  const wheelMaterial = matte(PALETTE.driven, {
    metalness: 0.10,
    roughness: 0.62,
  });
  const treadMaterial = matte(PALETTE.brass, {
    metalness: 0.10,
    roughness: 0.67,
  });
  const whiteMaterial = matte(PALETTE.white, { roughness: 0.44 });

  const wheelRotor = new THREE.Group();
  wheelRotor.userData.axis = Z_AXIS.clone();
  wheelRotor.userData.role =
    'horizontal-axis-cage-wheel-turned-by-animal-weight';
  root.add(wheelRotor);
  const sideRings = [];
  const radialSpokes = [];
  for (const side of [-1, 1]) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(wheelRadius - 0.07, 0.070, 12, 96),
      wheelMaterial,
    );
    ring.position.z = side * wheelWidth / 2;
    ring.userData.side = side;
    ring.userData.role = 'one-of-two-rigid-side-rings-of-treadwheel';
    sideRings.push(ring);
    wheelRotor.add(ring);
    // Brown draws each face as a square lattice: two pairs of parallel
    // chord bars crossing at right angles around a square about the axle,
    // not radial spokes.
    for (let index = 0; index < 4; index += 1) {
      const direction = index < 2 ? 0 : Math.PI / 2;
      const offset = (index % 2 === 0 ? -1 : 1) * latticeOffset;
      const halfLength = Math.sqrt(
        (wheelRadius - 0.07) ** 2 - offset ** 2,
      );
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(2 * halfLength, 0.12, 0.060),
        wheelMaterial,
      );
      spoke.rotation.z = direction;
      spoke.position.set(
        -Math.sin(direction) * offset,
        Math.cos(direction) * offset,
        side * wheelWidth / 2,
      );
      spoke.userData.halfLength = halfLength;
      spoke.userData.latticeOffset = offset;
      spoke.userData.index = index;
      spoke.userData.side = side;
      spoke.userData.role = 'radial-cage-wheel-side-spoke';
      radialSpokes.push(spoke);
      wheelRotor.add(spoke);
    }
  }
  const treadBoards = [];
  for (let index = 0; index < treadCount; index += 1) {
    const angle = index * treadPitch;
    const tread = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, boardThickness, wheelWidth * 0.92),
      treadMaterial,
    );
    tread.position.set(
      Math.cos(angle) * innerTreadRadius,
      Math.sin(angle) * innerTreadRadius,
      0,
    );
    tread.rotation.z = angle + Math.PI / 2;
    tread.userData.index = index;
    tread.userData.role =
      'cross-width-internal-tread-board-rigid-with-wheel';
    treadBoards.push(tread);
    wheelRotor.add(tread);
  }
  const axialRails = [];
  for (let index = 0; index < 8; index += 1) {
    const angle = index * FULL_TURN / 8;
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(0.075, 0.075, wheelWidth),
      wheelMaterial,
    );
    rail.position.set(
      Math.cos(angle) * (wheelRadius - 0.07),
      Math.sin(angle) * (wheelRadius - 0.07),
      0,
    );
    rail.userData.index = index;
    rail.userData.role = 'internal-cage-brace-between-treadwheel-rings';
    axialRails.push(rail);
    wheelRotor.add(rail);
  }
  const wheelIndex = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.065, 0.035),
    whiteMaterial,
  );
  wheelIndex.position.set(1.37, 0, wheelWidth / 2 + 0.055);
  wheelIndex.userData.role =
    'white-index-showing-treadwheel-and-output-shaft-rotation';
  wheelRotor.add(wheelIndex);

  const { pose, ...horse } = makeHorse();
  root.add(horse.animal);

  const axle = cylinderAlongZ(0.12, 2.18, darkMaterial, 30);
  axle.userData.role = 'horizontal-output-axle-rigid-with-treadwheel';
  wheelRotor.add(axle);
  const fixedBearings = [];
  const bearingArms = [];
  const supportPosts = [];
  for (const side of [-1, 1]) {
    const bearing = cylinderAlongZ(0.22, 0.28, frameMaterial, 30);
    // 0.16 further out than first built: the riveted rim band and its rivet
    // heads reach z 0.82, so the standards stand clear of them.
    bearing.position.z = side * 0.98;
    bearing.userData.fixed = true;
    // The camera-side (front) frame would cover Brown's face view; only the
    // rear bearing standard is presented (see source-presentation 376).
    const face = side > 0 ? '-front' : '';
    bearing.userData.role = `fixed-side-bearing-for-treadwheel-axle${face}`;
    fixedBearings.push(bearing);
    root.add(bearing);
    const post = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 2.22, 0.30),
      frameMaterial,
    );
    post.position.set(1.86, -1.08, side * 1.0);
    post.userData.fixed = true;
    post.userData.role = `fixed-bearing-standard-outside-wheel-cage${face}`;
    supportPosts.push(post);
    root.add(post);
    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(1.92, 0.18, 0.30),
      frameMaterial,
    );
    arm.position.set(0.93, 0, side * 1.0);
    arm.userData.fixed = true;
    arm.userData.role = `fixed-overhung-arm-carrying-wheel-bearing${face}`;
    bearingArms.push(arm);
    root.add(arm);
  }
  const baseRails = [];
  for (const z of [-1.02, 1.02]) {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(4.82, 0.18, 0.34),
      frameMaterial,
    );
    rail.position.set(0, -2.17, z);
    rail.userData.fixed = true;
    rail.userData.role = `fixed-base-rail-for-treadwheel-frame${z > 0 ? '-front' : ''}`;
    baseRails.push(rail);
    root.add(rail);
  }

  const update = (time) => {
    const state = stateAtTime(time);
    wheelRotor.rotation.z = state.wheelAngle;
    pose(state);
    root.userData.currentState = state;
    root.userData.weightDrive = {
      outputPower: state.outputPower,
      torque: state.animalWeightTorque,
    };
  };

  root.userData = {
    archetype: movement.archetype,
    blocks: {
      ...horse,
      axle,
      axialRails,
      baseRails,
      bearingArms,
      fixedBearings,
      radialSpokes,
      sideRings,
      supportPosts,
      treadBoards,
      wheelIndex,
      wheelRotor,
    },
    degreesOfFreedom: {
      independentPrescribedInputs: 1,
      input:
        'animal walking upward relative to the interior tread at the same speed that the wheel surface moves downward',
      note:
        'the wheel and output axle are one rigid rotor; wheel phase drives the four-beat gait visualization and its stance and swing intervals',
      storedEnergyStates: 0,
    },
    dynamics: {
      idealizations: [
        'rigid cage wheel, axle, braces, and tread boards',
        'animal body held at one mean world position while its legs display a smooth gait',
        'no relative slip in the mean animal-to-tread climbing balance',
        'constant animal mass and gravitational field',
        'steady output load balancing the animal-weight torque so speed is uniform',
      ],
      sourceSpecifiesDimensionsTimingTreadCountAnimalMassOrLoad: false,
      treatment:
        'Brown specifies the weight-driven operating principle and historical applications but no numerical dimensions, speed, tread count, animal mass, or load; geometry and gait are engineered, while rigid-wheel motion, relative climb, gravity torque, and power are solved analytically',
    },
    fidelity: 'authored',
    geometry: {
      animalCenterOfMass,
      animalStationAngle,
      animalStationPoint,
      gaitAngularSpeed,
      gaitCyclesPerWheelTurn,
      innerTreadRadius,
      legPhaseOffsets: horseOffsets,
      treadCount,
      treadPitch,
      wheelPeriod,
      wheelRadius,
      wheelStartAngle,
      wheelWidth,
    },
    mechanism:
      'one-animal-walks-up-one-side-of-the-interior-of-one-horizontal-axis-cage-treadwheel-so-gravity-turns-the-rigid-wheel-and-coaxial-output-shaft',
    officialDescription: movement.description,
    sourceAnimation: {
      available: false,
      officialCanvasModelPresent: false,
      pageMarksAnimationUnavailable: true,
      sourcePrescribedTiming: false,
    },
    sourceReference: {
      brownPlate376: {
        horseHeadCenter: new THREE.Vector2(151, 250),
        horseTorsoCenter: new THREE.Vector2(252, 317),
        imageHeight: 525,
        imageWidth: 525,
        innerWheelBottom: new THREE.Vector2(269, 457),
        innerWheelLeft: new THREE.Vector2(70, 257),
        measurementUncertaintyPixels: 9,
        outerWheelBottom: new THREE.Vector2(266, 499),
        outerWheelCenter: new THREE.Vector2(265, 261),
        outerWheelLeft: new THREE.Vector2(29, 257),
        outerWheelRight: new THREE.Vector2(501, 257),
        outerWheelTop: new THREE.Vector2(265, 26),
      },
      constructionEvidence: {
        explicitInBrownDescription: [
          'animal weight turns a tread wheel',
          'the animal attempts to walk up one side of the wheel interior',
          'horse-powered examples drove ferry-boat paddle wheels and other machinery',
          'smaller historical examples used a turn-spit dog to rotate roasting meat',
        ],
        engravingEvidence:
          'the plate shows one horse entirely inside a large circular cage wheel, two concentric side rims, repeated internal tread and brace members, and the animal facing upward on the left-hand interior side',
        reconstructionDisclosure:
          'wheel depth, sixteen tread boards, four diameter braces per side, eight axial ring connectors, supports, colors, speed, animal mass, and four-beat walk are engineered because Brown gives no values and the official page has no canvas animation; the gait is explanatory and not a biomechanical force simulation',
      },
      officialPage: 'https://507movements.com/mm_376.html',
      primaryScan: {
        archiveIdentifier: 'fivehundredseven00browiala',
        publicationYear: 1908,
      },
    },
    stateAtTime,
    timeline: {
      demonstrationPeriod: wheelPeriod,
      note:
        'one displayed wheel revolution advances all sixteen tread boards once around the cage and contains eight smooth closed gait cycles, returning every visible rigid and articulated index to its start pose',
    },
    transmission: {
      animalRelativeClimbSpeed,
      meanNoDriftLaw:
        'animal climbing velocity relative to the wheel is equal and opposite to the interior tread surface velocity at the animal station',
      outputPower,
      outputTorque: animalWeightTorque,
      treadPassingFrequency: treadCount / wheelPeriod,
      weightTorqueLaw:
        'output torque about the horizontal axle is the cross product of the animal center-of-mass offset and its weight',
    },
  };

  correctRunnerTreadParts(root, 376);
  update(0);
  root.userData.cameraFitBounds = new THREE.Box3(
    new THREE.Vector3(-2.62, -2.40, -1.26),
    new THREE.Vector3(2.62, 2.37, 1.26),
  );
  root.userData.groundFloorY = -2.27;
  // A narrow field keeps the face-on plate view flat: the rear rim and the
  // tread ends stay hidden behind the front rim band.
  root.userData.cameraFov = 16;
  markShadows(root);
  return {
    cameraDirection: new THREE.Vector3(2.8, 2.0, 11.8),
    root,
    update,
  };
}

export function createAuthoredAnimalTreadwheelMovement(movement) {
  if (movement.id !== 376) return null;
  const model = animalInteriorTreadwheel(movement);
  const { blocks } = model.root.userData;
  model.root.userData.workingPartsReview.qualification =
    'Four-beat hoof placement follows the individual boards. Mean weight torque is prescribed. Contact forces and passive balance remain unqualified.';
  finishRunnerTread(model, 376);
  // Brown draws no separate treads, only a narrow inner ring just inside the
  // riveted band: the boards and their brackets take the rim's colour so
  // they read as that ring rather than as bright slats.
  // Brown's hatched circle fills the lattice's central square on each face:
  // a boss keyed on the axle whose rim runs into the four chord bars, so
  // the output axle is carried by the cage rather than floating inside it.
  const { wheelWidth } = model.root.userData.geometry;
  const latticeOffset = Math.abs(blocks.radialSpokes[0].userData.latticeOffset);
  const bossOuter = latticeOffset - 0.03;
  // p89: the boss is 0.05 deep, its faces 0.005 inside both faces of the
  // 0.06 chord bars (they lay in the bars' faces and z-fought); the bars
  // cover its rim where they cross it, as they did from the default view.
  const bossHalfDepth = 0.025;
  // p96: the bosses are solid discs and the output axle is one overhung
  // stub standing out of the near (camera-side) boss, which is Brown's
  // hatched section. A through axle would impale the horse, whose back
  // straddles the wheel axis (the cage is carried by the stub alone).
  blocks.axleBosses = [-1, 1].map((side) => {
    const boss = new THREE.Mesh(new THREE.CylinderGeometry(bossOuter, bossOuter, 2 * bossHalfDepth, 64), blocks.axle.material);
    boss.rotation.x = Math.PI / 2;
    boss.position.z = side * wheelWidth / 2;
    boss.userData.role = 'axle-boss-joining-output-axle-to-lattice-bars';
    blocks.wheelRotor.add(boss);
    return boss;
  });
  const axleRadius = blocks.axle.geometry.parameters.radiusTop;
  const axleOuterZ = blocks.axle.geometry.parameters.height / 2;
  // The stub's inner end cap is buried 0.01 inside the near boss.
  const stubInnerZ = wheelWidth / 2 - bossHalfDepth + 0.01;
  blocks.axle.geometry.dispose();
  blocks.axle.geometry = new THREE.CylinderGeometry(axleRadius, axleRadius, axleOuterZ - stubInnerZ, 30);
  blocks.axle.position.z = (axleOuterZ + stubInnerZ) / 2;
  blocks.axle.userData.role = 'overhung-output-axle-stub-rigid-with-treadwheel';
  model.root.userData.axleStub = {innerZ: stubInnerZ, outerZ: axleOuterZ, radius: axleRadius};
  // p96: each tread is one channel extrusion: the board and two end cheeks
  // rising to the riveted band, in place of a board, two narrower bracket
  // blocks and their lips. The cheek ends sit 0.005 inside the bands.
  const boardHalfThickness = blocks.treadBoards[0].geometry.parameters.height / 2;
  const boardWidth = blocks.treadBoards[0].geometry.parameters.width;
  const { innerTreadRadius } = model.root.userData.geometry;
  const bandInnerZ = Math.min(...blocks.faceRims.map((band) => {
    band.geometry.computeBoundingBox();
    const box = band.geometry.boundingBox;
    return Math.min(Math.abs(box.min.z), Math.abs(box.max.z));
  }));
  const cheekOuterZ = bandInnerZ + 0.005;
  const cheekInnerZ = cheekOuterZ - 0.185;
  const cheekTopRadius = 2.055;
  // Shape x is the axial coordinate, shape y the board's local y, which
  // points toward the axis (local y = innerTreadRadius - r).
  const yAt = (radius) => innerTreadRadius - radius;
  // p109: the sixteen square cheeks read as gear teeth inside the rim in
  // every view. Each face now carries one continuous flange ring (the
  // cheeks' section swept all round: r from the boards' underside to the
  // cheek top, z over the cheek depth), and each board is a plain board
  // whose ends run 0.005 into the two flanges.
  const flangeInnerRadius = innerTreadRadius - boardHalfThickness;
  const boardEndZ = cheekInnerZ + 0.005;
  const channel = new THREE.Shape([
    [-boardEndZ, yAt(innerTreadRadius - boardHalfThickness)],
    [boardEndZ, yAt(innerTreadRadius - boardHalfThickness)],
    [boardEndZ, yAt(innerTreadRadius + boardHalfThickness)],
    [-boardEndZ, yAt(innerTreadRadius + boardHalfThickness)],
  ].map(([x, y]) => new THREE.Vector2(x, y)));
  blocks.treadFlanges = [-1, 1].map((side) => {
    const ring = new THREE.Shape();
    ring.absarc(0, 0, cheekTopRadius, 0, 2 * Math.PI, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, flangeInnerRadius, 0, 2 * Math.PI, true);
    ring.holes.push(hole);
    const geometry = new THREE.ExtrudeGeometry(ring, { depth: cheekOuterZ - cheekInnerZ, bevelEnabled: false, curveSegments: 192 })
      .translate(0, 0, side > 0 ? cheekInnerZ : -cheekOuterZ);
    const flange = new THREE.Mesh(geometry, blocks.faceRims[0].material);
    flange.userData.role = 'continuous-inner-tread-flange-ring-joining-boards-to-riveted-band';
    flange.userData.side = side;
    blocks.wheelRotor.add(flange);
    return flange;
  });
  const channelGeometry = new THREE.ExtrudeGeometry(channel, { depth: boardWidth, bevelEnabled: false })
    .translate(0, 0, -boardWidth / 2)
    .rotateY(Math.PI / 2);
  for (const tread of blocks.treadBoards) {
    tread.geometry.dispose();
    tread.geometry = channelGeometry;
    tread.userData.role = 'internal-tread-board-between-continuous-flange-rings';
  }
  for (const mount of blocks.treadMounts) {
    mount.removeFromParent();
    mount.geometry.dispose();
  }
  blocks.treadMounts = [];
  model.root.userData.treadChannel = { cheekInnerZ, cheekOuterZ, cheekTopRadius, boardWidth, boardEndZ, flangeInnerRadius };
  const rimMaterial = blocks.faceRims[0].material;
  for (const part of blocks.treadBoards) {
    part.material = rimMaterial;
  }
  return model;
}

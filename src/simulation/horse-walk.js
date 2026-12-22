import { MathUtils, Vector2 } from 'three';

const TAU = 2 * Math.PI;
const STANCE = 0.58;
const LEAD = 0.20;
const forearm = 0.43;
const cannon = 0.26;

// Near fore, near hind, far fore, far hind. Each hind foot lands a
// quarter stride before the forefoot on the same side.
export const horseTreadCount = 16;
export const horseOffsets = [0, TAU / 4, TAU / 2, 3 * TAU / 4];
export const horseJoints = {
  kneeDepth: forearm, filletRadius: 0.105,
  pasternDepth: forearm + cannon, pasternRadius: 0.060,
};

const origin = new Vector2();

// Derivatives here are per radian of stride. The y axis of each tread
// points inward and x is tangent to the wheel, in the direction of travel.
function foothold(front, t, angleAtStrike, strideAngle, faceRadius) {
  const u = Math.max(0, (t - STANCE) / (1 - STANCE));
  const du = 1 / ((1 - STANCE) * TAU);
  // Travel with the board, then recover two pitches during swing.
  // The quintic eases back into the speed of the next board.
  const advance = u ** 3 * (10 + u * (-15 + 6 * u));
  const a = angleAtStrike + strideAngle * (t - advance);
  const da = strideAngle * (1 / TAU - 30 * u ** 2 * (1 - u) ** 2 * du);
  const sin = Math.sin(Math.PI * u), cos = Math.cos(Math.PI * u);
  const arch = sin ** 2, dArch = 2 * Math.PI * sin * cos * du;
  const height = front ? 0.12 : 0.15;
  const curl = front ? 0.52 : 0.20;
  const footAngle = a + curl * arch * (0.5 + 1.8 * cos);
  const dFoot = da + curl * (dArch * (0.5 + 1.8 * cos) - arch * 1.8 * Math.PI * sin * du);
  // The baked sole is centred at (-.073, -.86). Give the board face
  // 0.0015 clearance in model units and solve back to the fetlock.
  const sole = new Vector2(front ? -0.030 : 0.079, -faceRadius + 0.0015 + height * arch)
    .rotateAround(origin, a);
  const ankle = new Vector2(0.073, 0.86 - horseJoints.pasternDepth).rotateAround(origin, footAngle);
  const dAnkle = new Vector2(0, height * dArch).rotateAround(origin, a);
  dAnkle.x -= sole.y * da + ankle.y * dFoot;
  dAnkle.y += sole.x * da + ankle.x * dFoot;
  return { sole, footAngle, ankle: ankle.add(sole), dAnkle };
}

export function horseWalk(gaitPhase, gaitSpeed, startAngle, pitch, faceRadius) {
  const strides = gaitPhase / TAU;
  const cycle = Math.floor(strides);
  const p = strides - cycle + LEAD;
  const phase = TAU * p;
  const rock = Math.sin(2 * phase), dRock = 2 * Math.cos(2 * phase);
  const bounce = 2 * (phase - TAU * 0.12);
  const bodyX = -0.19 - 0.011 * rock;
  const bodyY = -0.56 - 0.015 * Math.cos(bounce);
  const bodyZ = 0.018 * Math.cos(phase - TAU * 0.16);
  const bodyTilt = MathUtils.degToRad(-24) + 0.024 * rock;
  const legStates = horseOffsets.map((offset, index) => {
    const front = index % 2 === 0;
    const initialBoard = (front ? 8 : 11) + (index >= 2 ? 1 : 0);
    const local = p + offset / TAU;
    const t = local - Math.floor(local);
    const treadIndex = MathUtils.euclideanModulo(initialBoard - 2 * (cycle + Math.floor(local)), horseTreadCount);
    const angleAtStrike = startAngle + (initialBoard - horseTreadCount - 2 * (LEAD + offset / TAU)) * pitch + Math.PI / 2;
    const { sole, footAngle, ankle, dAnkle } = foothold(front, t, angleAtStrike, 2 * pitch, faceRadius);

    // The shoulder blade slides and the stifle swings under the barrel.
    const swing = TAU * t;
    const reach = front ? 0.096 : 0.084;
    const dx = -reach * Math.cos(swing - 0.18);
    const dy = front ? 0.012 * Math.cos(swing - 0.18) : 0.017 * Math.sin(swing);
    const rootX = (front ? -0.455 : 0.29) + dx;
    const rootY = (front ? -0.238 : -0.247) + dy;
    const hip = new Vector2(rootX, rootY).rotateAround(origin, bodyTilt);
    const dHip = new Vector2(reach * Math.sin(swing - 0.18),
      front ? -0.012 * Math.sin(swing - 0.18) : 0.017 * Math.cos(swing)).rotateAround(origin, bodyTilt);
    dHip.x -= dRock * (0.011 + 0.024 * hip.y);
    dHip.y += 0.030 * Math.sin(bounce) + 0.024 * dRock * hip.x;
    hip.x += bodyX;
    hip.y += bodyY;

    // Two fixed lengths. The carpus folds forwards and the hock backwards.
    const v = ankle.sub(hip), dv = dAnkle.sub(dHip);
    const d2 = v.lengthSq();
    const cosine = (d2 - forearm ** 2 - cannon ** 2) / (2 * forearm * cannon);
    if (Math.abs(cosine) >= 1) throw new Error('Horse hoof exceeds leg reach');
    const lowerAngle = (front ? 1 : -1) * Math.acos(cosine);
    const sin = Math.sin(lowerAngle);
    const upper = Math.atan2(v.x, -v.y) - Math.atan2(cannon * sin, forearm + cannon * cosine);
    const dLower = -v.dot(dv) / (forearm * cannon * sin);
    const dUpper = (v.cross(dv) - cannon * (forearm * cosine + cannon) * dLower) / d2;
    return {
      index, phase: gaitPhase + TAU * LEAD + offset, planted: t <= STANCE, treadIndex,
      rootX, rootY, dx, dy, sole, footAngle, lowerAngle, upperAngle: upper - bodyTilt,
      pasternAngle: footAngle - upper - lowerAngle,
      upperAngularSpeed: (dUpper - 0.024 * dRock) * gaitSpeed,
      lowerAngularSpeed: dLower * gaitSpeed,
    };
  });
  return {
    legStates, bodyX, bodyY, bodyZ, bodyTilt,
    neckAngle: 0.057 * Math.sin(2 * phase - 0.7),
    tailAngle: 0.075 * Math.sin(gaitPhase / 2),
  };
}

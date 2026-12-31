import { plate, poly, circle, disk, polygonClipping as clip } from './finite-plate-geometry.js';
import { PALETTE } from './primitives.js';
import { tangentProfile } from './tangent-profile.js';

const hole = (center, radius) => poly(circle(center, radius, 128));

// In both engravings the auxiliary crank passes in front of the pitman.
// Bring its journal out on the same side, since a rear shaft at this
// point would pass straight through the swinging bar.
export function addFrontCrankBearing(add, name, center, face, flangeRadius) {
  const ring = (radius) => clip.difference(hole([0, 0], radius), hole([0, 0], .104));
  add(name, disk(.10, face - .20, face + .20, 96), 'fixed', PALETTE.ink, [...center, 0]);
  add(name + 'Bearing', plate(ring(.145), face + .02, face + .12), 'fixed', PALETTE.muted, [...center, 0]);
  add(name + 'BearingFlange', plate(ring(flangeRadius), face + .12, face + .18), 'fixed', PALETTE.muted, [...center, 0]);
}

export function addVariableCrankPitman(add, g, slotted) {
  const L = g.leftSpan, R = g.rightSpan;
  const eye = slotted ? .16 : .21;
  const bar = poly(tangentProfile([[-L, 0, eye], [0, 0, .32], [R, 0, .22], [0, 0, .32]]));
  const pitman = clip.difference(bar, hole([-L, 0], slotted ? .076 : .104), hole([0, 0], .104), hole([R, 0], .114));
  add('pitman', plate(pitman, .30, .46), 'pitman', PALETTE.driver);
  add('wristPin', disk(.11, 0, .50, 96), 'pitman', PALETTE.ink, [R, 0, 0]);

  // The round seat at the centre of the widening bar is behind the
  // short crank. Both ends of that crank are tangent to their web.
  const seat = clip.difference(hole([0, 0], .30), hole([0, 0], .104));
  add('auxiliarySeat', plate(seat, .46, .50), 'pitman', PALETTE.muted);
  const crank = clip.difference(poly(tangentProfile([[0, 0, .19], [g.radius, 0, .135]])),
    hole([0, 0], .104), hole([g.radius, 0], .104));
  add('auxiliaryCrank', plate(crank, .54, .72), 'auxiliary', PALETTE.brass);
  add('auxiliaryPin', disk(.10, .28, .74, 96), 'pitman', PALETTE.ink);
  addFrontCrankBearing(add, 'auxiliaryShaft', [0, 0], .72, .19);
}

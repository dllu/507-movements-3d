# Leaf and spiral spring review

Codex (GPT-6), 2026-12-30. Screened the descriptions, movement records and
parts for 287, 315–319, 322–395, 397–399, 404, 407 and 420–507. The helical
springs in 357 and 391 are covered separately. Compared Chrome playback at
rest and at travel extremes with Brown's engravings. The only changed
movement with an [original animation](../src/data/source-animations.json)
is [392](https://507movements.com/mm_392.html).

## Changes

The percentages below compare the longest and shortest sampled paths
before correction. Dimensions are in each model's own units.

- [318](https://507movements.com/mm_318.html), [319](https://507movements.com/mm_319.html)
  and [373](https://507movements.com/mm_373.html) had spiral length changes
  of 4.11%, 5.66% and 3.01%. Each reference chord now turns at constant
  length. Two bending modes approximate the end reactions and close the
  spiral at its fixed stud. On 318 the outer half-turn stays circular
  through P. Slender pins preserve the 0.020 opening while the next turn
  expands. The visible ribbon cleared both pins and the adjacent turn
  cleared the stud by at least 0.00039 in a 321-pose planar sweep, excluding
  the final span seated in the stud. The active-length rate law remains
  ideal. Brown omits the internal spirals in 319 and 373, so their corrected
  states stay hidden.
- On 319 the visible bimetal arms used to **shorten** as they heated, from
  5.887 to 5.626 between head and weight. The arms now bend farther around
  the staff as the weights move inward. Their length grows from 5.677 to
  5.855, tracking the main bar's exaggerated thermal expansion to first
  order. The compensation law still prescribes weight radius. The existing
  33-pose passage and head checks pass. The projecting ends remain inferred
  and excluded from the inertia model.
- On 392 the entire saw leaf stretched 2.91%. Brown draws a turned-up end
  projecting past the blade. The reconstructed blade eye pivots and slides
  over the strip. Its overhang varies from 0.219 to 0.320 while total
  material length stays 3.535895. The animation's crank and slider agree
  with the reconstruction. Its raised, circular spring guide differs from
  the engraving's level right clamp, retained here. The cantilever shape,
  preload and frictionless eye are approximations. Eye clearance was
  checked at the rendered strip vertices over 81 poses.
- [420](https://507movements.com/mm_420.html) had a 22.92% length change
  and overlapping cylinders. One continuous flat leaf now holds a
  1.916990 centreline. Its heel is fixed and the pad slips from radius
  1.180 at lift-off to 1.596 at impact. An end-loaded bending mode fits
  the pad to the underside of the lever and stops at the free shape.
  Checked the arm, shoe, head and lip, including the strike pose. The
  prescribed hammer motion and [MuJoCo cord bakes](open-rope-motion.md)
  are unchanged. The spring force is a quasi-static readout.

[Length and interface tests](../tests/leaf-spring-length.test.mjs) sample
241 poses per spiral and 401 bell poses plus impact. Changes in individual
spiral and bell chords stay below 1e-11. These are selected checks. Strip
bending is computed geometrically with no new dynamics or contact solver.

## Other candidates

- 287 already solves sleeve travel at constant leaf length (6.059682).
  The same strip renderer now serves 420. The two opposed weights remain
  as drawn. 315's suspension has constant tilt and length. 317's thermal
  bar already bows upward and lengthens on heating. Both remain idealized.
- 404 and 407 preserve their elastic drawing edges. Each side of 499's
  Bourdon tube preserves arc length. Their existing bending laws remain.
- 360 models a pawl bias without a spring mesh. Despite old ledger wording,
  378 uses counterweights and 385 a hanging weight. 444 likewise shows
  the weight option. Cord, belt, diaphragm, steam-coil, air-cushion and
  gate-leaf references elsewhere in the screen have no mechanical spring
  deformation to correct.

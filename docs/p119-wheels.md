# Hydraulic review of the wheels and turbines, pass 119

GPT-6.3 Astra, 2026-12-30. I compared each of Brown's plates and
captions for 430–438 with the browser loader before and after the edits.
I used one SwiftShader page at a time, the opening view, a later front
view and inclined front and rear views. Additional close views covered
the inlets, rotating loads, tailwater and lower outlets. The
[previous review](p116-wheels.md) records that no official animated
reference was available for these nine.

## Vertical wheels

- **430.** The feed had stopped at a fixed circle. Between buckets, the
  splash could hang in air above the board or water below. The rectangular
  stream contracts after the flume. The two faces of its falling section
  now stop independently at the first bent partition, exposed load or
  drum. The impact spray uses the current frame's contact. The outgoing
  streams end open and level at the pit floor, avoiding coincident end
  discs. This models the boundaries of the sheet and omits detailed
  breakup when a lip cuts through the middle.
- **431.** Removed the second tube running underwater. The existing
  single channel follows the bed and the open sluice. Its streaks
  accelerate under the gate and continue through the paddles. The
  submerged boards displace no additional volume in this illustration.
- **432.** The charge starts as the leading float reaches the inlet. A
  fully immersed pocket reaches both radii. The visible level and the
  normalized weight ramp are distinct while the fixed breast closes
  the cell. Both limits of each pocket follow the curved walls, with
  board thickness accounted for. The water at the head and tail opens
  around each moving charge. The sides share the intake's sampled arc
  and the submerged continuation belongs to the tailwater only. Flow
  streaks now run directly on the race surfaces. The front cheek is
  still a sectional omission and drainage is prescribed.

## Horizontal wheels and reaction mill

- **433.** The feed starts at the top of the trough with a flat floor,
  walls and rectangular section aligned with its slope. The moving
  spill joins each board without a cap on the wood. The film has a
  short first segment even as a board leaves the jet. The transfer of
  flow between neighboring scoops and the amount of spray are inferred.
- **434.** Replaced isolated streams with a free surface reaching the
  actual eight guide profiles and eighteen moving passages. It passes
  over the boundary ring, then turns down beyond the outer runner.
- **435.** The sixteen outer inlets now feed the twenty moving inner
  passages across a common circle, continuing directly into the central
  falling curtain. Both turbine models sample their sliding interface
  on one polygon even when their vane pitches differ. These are
  prescribed free surfaces. They omit submerged circulation, pressure
  and the wakes of supports.
- **436.** The inlet follows the back half of the rectangular bore. Its
  free fall ends at a matching notch in the receiving surface. A single
  water section clears the fixed drum and continues through both rows
  into the open bottom of the runner, fading above the step bridge.
  Vane and spoke displacement inside that envelope is approximate.
- **437.** One tangential inlet and spiral skin replaces two overlapping
  volumes and a submerged circulation ribbon. The casing ends against
  the inlet with a short wall and bed. Water runs inward from the
  scroll, follows each inclined sector and leaves its low edge under
  gravity. The four falling sheets are steady in the rotating frame.
- **438.** The trough section matches the water. Its fall enters a
  matching opening in the hopper. The base of the hopper is open into
  the shaft bore, without an internal disc at the join. The jets retain
  their release-time trajectories. Pressure and the internal flows
  through the branch elbows are inferred.

## Checks and limits

The twelve tests in `tests/p119-wheel-water.test.mjs` cover the four
rectangular sections, actual pool openings, moving feed impact and
spray replay, absence of the second channel stream, breast-wheel
immersion and submerged contacts, coincident sliding perimeters and
the direction of the cascades. I also ran the nine individual movement
suites, all three family solid checks and the pass 116 discharge checks.
The separate loop screen for 430 found zero position jump at six and
twelve seconds.

The eight-phase coincident-face screen found no flagged pairs on
431–438. The twelve remaining pairs on 430 are at the drum and board
roots, totaling 0.000000559 of squared scene diagonal. The screen
separately reports same-material seams within spray and thin board
films on 430, 433 and 438. The views did not show an extra wall
dividing the water there. This screen samples surfaces, with no
continuous collision guarantee. All nine retain prescribed motion
and analytic or illustrative water geometry. None uses production
MuJoCo or a fluid solver.

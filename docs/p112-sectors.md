# Four-plane sector gears, movement 223

Codex compared the [engraving and animation](https://507movements.com/mm_223.html)
with the production model at cycle fractions 0, 0.25, 0.33, 0.5, 0.66 and
0.75, then checked the oblique and rear views. The original animation shows
the same sense of rotation and four speed intervals. The site warns that its
transition teeth interfere. The 3D model retains the prescribed switches and
uses relieved teeth to clear those transitions.

## What changed

- The [earlier web laps](p64-fix-b2-review.md) were eight extra wedges,
  each about 8° wide, added to block the view between the planes. Removing
  them in a trial view left the dark parallelograms noted in the
  [pass 109 audit](p109-audit-171-340.md). Those marks are cast shadows.
  The wedges themselves were visible when orbiting. All eight are gone.
- Each of the eight sectors is now a single constant-depth plate from its
  bored hub out to its involute teeth. Root and tip arcs run between the
  flanks. The driver end teeth terminate exactly on the two radial edges.
  The offline cutter generates a new uncut blank directly from these
  dimensions, then sweeps its mate through 32,769 poses. It checks that
  each blank encloses one bore before cutting.
- In the local engraving, contours 21 and 8 from the default
  [extraction tool](engraving-extraction.md) bound the hatched shaft ends.
  Their centres are roughly (247, 178) and (245, 417), about 239 pixels
  apart. Both are about 30 pixels across inside the outer ink. A four-unit
  centre distance gives a shaft radius of 0.25 and a collar radius of 0.5.
  Both shafts extend 0.02 beyond each end of the assembled stack.
- Brown gives no axial dimensions. The four 0.22-thick plates now have
  0.03 between planes. Pairs 2, 1, 3, 4 run from back to front, keeping
  each change within two plane spacings. The initial camera looks along
  the shafts with a 6° field of view. At other angles the actual clearance
  between planes shows through. Narrow seams can also show during rotation.

## Evidence and scope

The [contact report](validation/221-222-223-contact.json) tests projected
rendered solids in each of the four shared planes at 538 poses including
the handoffs. No paired overlap was found. The maximum active gap is
0.006787. Results for 221 and 222 are unchanged. Only 223 uses this
geometry. All three remain analytical, with no production MuJoCo. The
instantaneous speed changes, loaded mesh, backlash and exact historical
tooth forms remain unvalidated.

All 27 tests in the 221, 222, 223 and variable-idler-solids suites passed.
They check the angular limits, closed and consistently wound boundaries,
bore and collar fit, axial separation, profile contact report and analytical
motion. The production face, faceting, coincident-face and loop screens
reported no issues. The overhang screen flagged only the two front collars,
both drawn in the engraving. This is scoped evidence for these interfaces
and poses.

To reproduce with Shapely 2.0.7 installed, run the following from the project root.

```sh
node scripts/export-variable-idler-contact.mjs
python3 scripts/generate-stepped-sector-relief.py
node scripts/export-variable-idler-contact.mjs
python3 scripts/review-variable-idler-contact.py
node --test --test-concurrency=1 tests/movement-{221,222,223}.test.mjs tests/variable-idler-solids.test.mjs
```

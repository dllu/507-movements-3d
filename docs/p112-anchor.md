# Movement 303 • Graham anchor

Historical measurements below describe pass 112. [Pass 115](p115-escapements.md)
refitted the impulse faces and [pass 128](p128-late.md) broadened the crown
and blended its shoulders into the arms.

Codex reviewed the [engraving](../public/engravings/mm_303.png) beside the
production view, the back at the opposite lock and oblique close-ups of C, D
and E during the swing. Brown describes concentric locking faces. The site
has no animated reference for this plate. The contour extractor over
`--roi 80,0,310,162` confirmed straight arms and short bent ends. The dots,
lettering and incisions crossing the top eye were excluded.

The previous two arm solids occupied the same 40-sided hub. Both outside
elbows had steps where the arm met an octagonal end. Cutting the blank one
tooth pose at a time also left irregular working edges. The
[generator](../scripts/generate-graham-303-anchor.mjs) now lays out D–C–E as
one 409-vertex perimeter. Each arm meets the outer arc at a tangent fillet.
The locks are circular about C, the impulse faces are flats fitted to the
middle of the prescribed stroke, and the 42° and 48° relief cuts clear the
next tooth. One arbor runs through actual bores in the plate and pendulum
strap. It ends 0.01 inside the back face of the strap. The wheel and
prescribed four-second motion are unchanged.

## Checks

- The generator checks the full wheel perimeter against the plate over
  4,000 intervals. The minimum nominal separation after reserving travel
  between samples was 0.01408. The bevel and running allowance was 0.01149.
  Repeating generation gave identical geometry.
- `node --test --test-concurrency=1 tests/movement-303.test.mjs tests/graham-303-working-solids.test.mjs`
  passed 15 tests. They cover both bores, elbow and tip continuity, 97
  rendered-solid poses and 2,001 poses for active tip proximity. Advancing
  the locked wheel 2° still put the tooth inside each pallet.
- The relative-motion screen at 257 poses and spacing 0.01 found no
  penetration between wheel and anchor assemblies. The faceting score
  fell from 3.64 to zero and no coincident face pair was flagged.

## Limits

The round eye at C simplifies the broad crown on the plate. Arm angles,
pallet thickness and hidden edges are inferred. The active nominal tip is
0.0150–0.0271 from the rendered lock or 0.0134–0.0274 from the impulse flat.
That small separation is visible at high magnification and the disconnected
parts screen detects it in two of six poses. The arbors have no frame in
the engraving. Swing, impulse and drop are prescribed without MuJoCo.

# Rope motion in 086, 278 and 420

Reviewed by Codex (GPT-6) on 2026-12-30, pass 121.

## What changes in the view

I compared the opening, action and recovery in Chrome with Brown’s engravings
and checked the motions from both sides. None of these three plates has a
2D animation in the [source inventory](../src/data/source-animations.json).
The captions establish the operation. The timing, rope properties and
directions of the small initial disturbances are reconstruction choices.

- [278, Otis safety stop](https://507movements.com/mm_278.html). At the
  arrest the short piece still stands upright in the eye, as drawn. It
  buckles, lands on the platform at about 0.74 s, bounces and settles.
  It used to shrink from 1.45 to 0.727 during collapse and 0.662 during
  reset. The same two rope sections stay in the scene throughout and meet
  with continuous strand phase. Once separated the upper end recoils and
  hangs independently of the falling platform. The pre-arrest drop, spring,
  pawls, upper recoil and demonstration reset remain prescribed. During
  reset the settled link angles unwind to vertical at fixed segment length.
- [086, reciprocating pump](https://507movements.com/mm_086.html). The
  existing catch and load solve supplies wheel motion, winding and the
  instant when the bucket stops. The free span develops a travelling bend
  visible above and below the plinth. The old bow pointed straight at the
  viewer. Both the winding lead and the last 0.20 units above the ferrule
  retain prescribed tangents. The free span starts 0.85 below the axle and
  moves down with the clamp during overrun. The local simulation uses the
  physical clock of the existing profile, twice the display clock. A
  geometry query without a timestamp uses the recorded shape near peak
  overrun, scaled to the queried slack.
- [420, spring-return bell hammer](https://507movements.com/mm_420.html).
  The cord straightens during the pull, waves after release and swings back
  as the hammer rebounds. The loose end below the hand has its own inertia.
  The moving span meets the grip 0.1875 units above the hand centre to keep
  the swinging cord clear of the fingers. The pull, hammer fall, spring
  response and bell motion are still scripted. The hand and loose end
  extend the drawing below its crop.

## Dynamics and playback

The [open rope solver](../src/simulation/mujoco-open-rope/physics.js)
uses the planar mass and tendon approach of [005](movement-005.md).
Each link has a distance equality. Neighbouring links resist bending and
changes in curvature. Motion at the pins is imposed by the mechanism.
Rope forces do not feed back into the mechanisms. Individual strands,
self-contact and out-of-plane motion are outside these simulations.

The [four setups](../src/simulation/mujoco-open-rope/problems.js) use unit
linear density and each model’s scene and time units. A small lateral
velocity starts buckling at the lift arrest and at the pump stop. The lift
has a contact plane at the top of B. The pump has box contacts on both
sides of the opening. Contact spheres include 0.006 and 0.014 units of
extra radius respectively to allow for soft contact and interpolation.

| Span | Links | Gravity | Bending rigidity | Drag per mass | Peak node difference | Peak link strain |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 278 lower end | 20 | 17 | 0.45 | 1.35 | 0.00388 | 0.74% |
| 086 hanging span | 40 | 5 | 0.68 | 1.4 | 0.03896 | 0.39% |
| 420 pull cord | 18 | 12 | 0.043 | 3.4 | 0.01396 | 3.05% |
| 420 loose end | 9 | 12 | 0.065 | 3.4 | 0.00043 | 3.32% |

The node differences compare steps of 1/8000 and 1/16000 s at 100 Hz.
Strain is the peak absolute deviation of the compliant links in the finer
solve before playback correction. The pump’s buckling path is particularly
sensitive to timestep. These values describe numerical agreement only.

[Playback](../src/simulation/mujoco-open-rope/playback.js) interpolates
the finer recording without loading MuJoCo. Free ends use unwrapped link
angles. Between two pins the player fits a cubic to the material coordinates
along and across the line between pins, then scales transverse offsets to
recover the paid-out length. The bell’s pull recording crosses the cycle
boundary. The loose end gets a full lead-in cycle and blends the small
remaining closure error out during the last stationary quarter second.

## Checks

Run from the repository root.

```sh
node scripts/bake-open-ropes.mjs
node --test tests/open-ropes.test.mjs tests/movement-278.test.mjs tests/pump-catch.test.mjs tests/movement-420.test.mjs tests/hauling-hand.test.mjs
node scripts/check-loop-seams.mjs --ids=86,278,420 --all
node scripts/screen-body-intersections.mjs --ids=86,278,420 --samples=65 --jobs=3 --out=artifacts/open-ropes-screen.json
```

- [Regression tests](../tests/open-ropes.test.mjs) compare all four
  recordings with fresh MuJoCo simulations. Repeating the bake produced
  byte-identical motion files. The loop screen found no jumps or pops
  in these three movements. The catalogue-wide test also flagged 445
  and 462. Both failures reproduced at the preceding commit, a63ae37f.
- The [body screen](../scripts/screen-body-intersections.mjs) now caches
  only the current surface per geometry. Retaining the dense 086 rope
  from every previous frame exhausted Node’s default heap.
- At 1,641 lift poses including recovery the lower piece stayed 1.45 units
  long. The closest node minus rope radius cleared the platform by 0.0051.
  The 65-pose body screen found the existing spring segment joins and
  seated pawl contacts.
- Across 1,651 pump poses around overrun, the centreline length error was
  below 0.000001 and clearance from the plinth opening after subtracting
  rope radius was at least 0.011. The 65-pose body screen reported only
  contacts below 0.00000024 at the catch stop and the two rope ends.
- At 201 bell poses I checked the rendered strand vertices against the
  hand and sleeve. Both cord sections stayed clear and joined at the grip.
  The body screen reports the deliberate tie-in at the lever and the
  meeting of the two strand bundles at the grip, along with existing
  spring seats, spring segment joins and hanger pin contact.
- These are sampled checks of specific surfaces and paths.

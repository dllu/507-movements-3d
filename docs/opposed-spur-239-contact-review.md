# Movement 239 · Paired stops for a spur gear

Codex (GPT-6), pass 126, 2026-12-31. This review replaces the fixed-stop
reconstruction and its old pocket-generation instructions.

## Reading the plate

The [engraving](../public/engravings/mm_239.png) shows two substantial
pivoted arms over an abbreviated spur wheel. The [source caption](https://507movements.com/mm_239.html)
identifies stops for a spur gear. The source has no registered animation
or specified input. The alternating drive, order of insertion, timing and
full tooth count are reconstruction choices.

I compared both versions from the front, checked the old and new working
ends up close, and inspected the engaged parts at an oblique angle. The
visible ink contours (crop 0,140,525,300 at 1.9 px simplification) informed
the arm curves. The wheel centre at (222,363) and pivots at (25,284) and
(496,253) retain the source layout. The hub and arbor follow the two
concentric circles. The full lower wheel is shown throughout the motion.

## Fit and motion

The previous model kept both arms fixed while the wheel rocked through 4°.
The revised wheel starts in motion. The right stop enters a gap while the
wheel is turning clockwise. The other stop follows once the wheel has
settled. Both rise to let it turn the other way, when the left stop takes
the load first.

The shared 20° involute generator supplies 18 teeth, the mating profile of
each broad head and the tooth meshes for MuJoCo. The two arms are at least
0.43 model units wide across the sampled sections and 0.34 thick, centred
in the 0.42 wheel thickness. Each tip tapers to a 0.017-wide lead. The left
lead is offset to clear the approaching tooth as it swings in.

| Check on the rendered solids | Result |
| --- | ---: |
| Right head as a fraction of the gap at pitch radius 2.46 | 98.92% |
| Right head as a fraction of the gap at radius 2.51 | 99.49% |
| Total angular play with only the right stop seated, upper bound | 0.0463° |
| Smallest sampled plate to tooth clearance, including both impacts | 0.000567 |
| Resisting moment per unit normal force, left and right | −2.321 and +2.322 |

The width checks cast rays across the mesh. Turning the wheel in either
direction with the right stop held fixed until a sampled point enters a
tooth bounds the residual backlash. A separate production sweep found no
unintended penetration in 513 poses across nine closed meshes and four
rigid bodies. The face and loop checks were clear. The proximity screen
flags the raised arms as separate from the gear and measures each plate
to its pin through the intervening boss. The fixed pins pass through the
boss bores throughout the cycle. The engraving omits the supporting frame.

## Dynamics and limits

The [live study](../src/simulation/opposed-spur-239-physics.js) has three
independent hinges. Applied torque drives the shaft against viscous drag.
Damped drives operate the stops on a chosen schedule. Only the wheel and
the working heads take part in the frictionless contact solve. The effective
inertias, damping and actuation are estimates. Contact margins leave a small
running clearance. The model does not establish impact stresses, strength,
or passive holding under gravity.

Both first contacts occurred under drive at about 1.236 rad/s, at 0.912 s
and 3.927 s of playback. At 1.14 s and 4.14 s the wheel was within 0.001 rad/s
of rest. With contact disabled the same inputs kept it turning at 1.239 rad/s.
Halving the step from 125 to 62.5 microseconds changed the wheel angle by
at most 0.00170 rad and either stop angle by at most 0.000257 rad at common
samples. The six-second recording repeats after a settling cycle. Cubic
interpolation with 208 keys reproduces simulated hinge angles within
0.00001 rad at the original ticks. Only the recording ships with the viewer.

## Reproduction

Run the bake without `--check` to update the recording. The refinement
option also runs the free-wheel control with collisions disabled.

```sh
node scripts/bake-opposed-spur-239.mjs --check --refine
node --test tests/movement-239.test.mjs tests/opposed-spur-239-contact.test.mjs
node scripts/screen-production-intersections.mjs --ids=239 --samples=513 --jobs=1 --out=/tmp/239-screen.json
node scripts/check-loop-seams.mjs --ids=239 --all
```

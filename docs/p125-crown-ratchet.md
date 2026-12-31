# Movement 237 · Crown ratchet

Codex (GPT-6), 2026-12-31. I compared the opening view with the
[engraving](../public/engravings/mm_237.png) and reviewed the drive, lift
and landing from above and in profile against the previous model. This
supersedes the dimensions and return path in the [earlier contact
review](crown-pawl-237-contact-review.md) and the pass 96 rim assessment.

## Why the pawl slipped off

The pawl rotates about the radial handle. As it lifts, the tip swings
outward. Its centre reached radius 1.695, beyond the 1.640 outer wall.
Checking only for interference with the teeth missed this loss of engagement.

| Dimension in model units | Previous | Revised |
| --- | ---: | ---: |
| Hinge height above tooth roots | 1.020 | 0.500 |
| Hinge to nose centre | 0.975 | 0.545 |
| Pawl width | 0.044 | 0.104 |
| Tooth height | 0.460 | 0.300 |
| Toothed band | 1.460–1.640 | 1.440–1.640 |
| Nose centre radius over a cycle | 1.552–1.695 | 1.521–1.566 |

The straight handle passes through the lowered hinge. The opening view
keeps its projected reach near 1.4 wheel radii and shows the shaft beneath
the cup. The [source caption](https://507movements.com/mm_237.html)
specifies intermittent output. It gives no tooth count or arm stroke and
the page has no registered 2D animation. I used 24 even teeth and a 27°
arm stroke. The crown advances one pitch clockwise (15°) every four seconds.

## Return and checks

The wider plate bears on its inner edge while climbing. The offline
generator fits 2,305 hinge angles to the tooth triangles using points on
the curved plate. It also checks 17 sections across the rounded end so a
sharp crest cannot slip between samples. Playback interpolates the angles,
clears the crest briefly and settles onto the next ramp. The next approach
retraces the lower ramp.

- The new regression samples the whole rounded tip and both flanks below
  crest height in 513 poses plus maximum lift. The smallest radial margins
  were 0.00839 inside and 0.00349 outside.
- The 257-pose production screen covered all 32 visible meshes in four
  bodies. The only measured overlap was a 1.52 × 10⁻⁸ residual at the
  pawl and tooth. No open meshes were excluded. Bore, drive direction,
  ramp lift, loop continuity and 24-cycle closure checks passed.
- At 131,073 sampled phases the working ramp gap ranged from 0.0001966
  to 0.0002083. The maximum normal speed residual during ramp following
  was 0.0562 model units per second or less. These are sampled geometric
  checks. Wheel holding, bias, friction, impact forces and the timing of
  the drop remain prescribed or unsolved. Production uses no MuJoCo.
- All 15 movement and contact tests passed. The return data regenerated
  byte for byte. The packaged page played, paused and reset on desktop
  and phone viewports.

```sh
node --test tests/movement-237.test.mjs tests/crown-pawl-237-contact.test.mjs
node scripts/generate-crown-pawl-237-return.mjs --check
node scripts/screen-production-intersections.mjs --ids=237 --samples=257 --jobs=1 --out=/tmp/237-screen.json
node scripts/check-loop-seams.mjs --ids=237 --all
```

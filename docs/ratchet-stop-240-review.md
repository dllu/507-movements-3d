# Movement 240 · Three ratchet-wheel stop varieties

Codex (GPT-6), pass 127, 2026-12-31. This review replaces the earlier
eighteen-tooth construction and prescribed lift tables.

## Reading the engraving

Brown's [plate](../public/engravings/mm_240.png) and [caption](https://507movements.com/mm_240.html)
compare three ways to check reverse rotation. There is no registered 2D
animation. I compared the earlier and revised models in the source view,
in detail at C and at the upper stops, and obliquely at rest and near
maximum lift. I used the visible contours in the crop from (0, 70) to
(525, 516) with 1.25 px simplification. Concealed edges and the drive are
inferred.

- The visible tips suggest about 20 teeth. I regularized the pitch at 18°
  about (214, 234), with radii of 120 and 134.6 engraving pixels. The
  short face leans back 1.65° from the root radius, with a 0.4° land and
  a long straight ramp to the next root. The earlier short face leaned
  the other way. The equal pitch shifts the three working tips by up to
  twelve pixels from the sketched corners.
- A curved hook at (54, 241) and a gently tapered gravity stop at (476, 144)
  each end in a single rounded tip. Both plates, C and the wheel share a
  centre plane. Their eyes have through bores and fitted pins.
- I read the extra zigzag above C as the wheel edge. C has one working tip,
  a pin at (214, 386) and an open curled handle. The top edge clears the
  preceding tooth as the handle rises. Its flat underside blends into a
  rounded heel to the right of the pivot.
- A folded leaf is fixed at the flared eye at (255, 455). Its upper face
  lies flat under C at rest. The contact moves along the leaf as the heel
  turns. Steel and brass finishes distinguish the two surfaces.

## Motion and limits

All three stops ride together to show the alternatives. A torque-controlled
shaft advances counterclockwise by about 1.33 pitches to give the tips time
to fall. Releasing the drive into a clockwise load seats the wheel one tooth
ahead. A stroke takes two simulated seconds, displayed over three seconds.
Twenty strokes give one complete turn.

The [offline MuJoCo model](../src/simulation/ratchet-stop-240-physics.js)
has four hinges. It uses the rendered wheel profile and convex cells from
the stop plates, including their eyes. Gravity returns the upper stops.
An upward preload and linear stiffness act through the changing moment
arm of C's heel. The browser interpolates 179 angle and velocity samples
and bends the strip to meet the lowest point of the heel, preserving
segment lengths. It runs no contact solver. The spring force is an ideal
approximation. The plate supplies no timing, scale, inertia, damping or
load values. Friction, leaf stress, vibration and holding capacity under
other loads remain unverified.

## Checks

- With 62.5 µs steps the least reported native gap was 0.000564 model
  units. All three stops contacted the wheel under reverse load. With
  contacts disabled the wheel was still moving clockwise at 0.419 rad/s
  after 1.8 seconds. Halving the step changed wheel angle by at most
  0.000070 rad and stop angles by at most 0.00224 rad at matching ticks.
- The [surface tests](../tests/ratchet-stop-240-working-parts.test.mjs)
  checked both sides of the wheel interfaces at 129 poses. The largest
  seated gap was 0.000801 or less, consistent with the two 0.0004 contact
  margins. Retaining-face normals give a resisting moment on the wheel
  and closing moments on the stops. Seventeen journal poses showed at
  least 0.00389 shaft clearance. A separate sweep transformed every stop
  outline vertex into wheel coordinates at each of the 32,001 playback
  ticks and checked it against the wheel polygon. The smallest vertex
  gap was 0.000562 model units.
- Across 65 poses the closest rendered heel-to-leaf gap stayed below
  0.0000004. In 241 poses the free end moved 4.21 engraving pixels and
  centreline length drift stayed below 0.000001%. The spring tests also
  check face orientation. A fixed-stock vertex must stay fixed even when
  the upper run passes close to it.
- The 513-pose production screen reported no penetrating pairs, including
  the deforming leaf. The face, disconnected-part and loop screens found
  no flagged pairs, detached parts or jumps. The wheel's absolute pose
  differs by one tooth each stroke. These are sampled checks of the
  reconstructed mechanism.
- The packaged desktop and phone views rendered, played, paused and reset
  without a browser error or a physics download. The shared interpolation
  and compression routines also reproduced 239's existing bake byte for byte.

## Reproduce

```sh
node scripts/generate-ratchet-stop-240-paths.mjs --check --refine
node scripts/bake-opposed-spur-239.mjs --check
node --test tests/{movement-240,ratchet-stop-240-working-parts,ratchet-wheel-bores,springs-catches}.test.mjs
node scripts/screen-production-intersections.mjs --ids=240 --samples=513 --jobs=1
node scripts/screen-coincident-faces.mjs --ids=240
node scripts/screen-disconnected-parts.mjs --ids=240
node scripts/check-loop-seams.mjs --ids=240 --all
```

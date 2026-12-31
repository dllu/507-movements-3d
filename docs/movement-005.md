# 005 · Releasing the tightening pulley

Reviewed by Codex (GPT-6), 2026-12-30, pass 120.

## Source and visible motion

[Brown’s engraving and caption](https://507movements.com/mm_005.html)
show B pressing on the left run. The site's 2D animation keeps B there
and rotates the two wheels clockwise at a fixed speed ratio of 10 to 7.
The caption also describes the loss of drive when B is withdrawn. The
release stroke, its timing, the load and the transient motion are inferred.

I compared the production loader's front view with the engraving and
inspected release, rebound, pickup, the next cycle and rotated views from
both sides. The four-spoke wheels, lever eyes, near-front camera and
pressed rope path retain the earlier reconstruction. B now swings a little
past vertical to leave room for the returning strand. The running rope
moves most on the left, overshoots and swings back. The right side flexes
less. The loop also drops below the lower tread. The lower wheel coasts,
briefly picks up some traction on the rebound, stops under load and starts
again as B returns. The upper wheel can still draw rope through the loose
loop.

## What is simulated

[The model](../src/simulation/mujoco-tightening-pulley/physics.js) uses
112 equal planar masses in a closed loop, distance constraints on adjacent
pairs and a damped bending force. All three wheels contact the moving nodes.
The lower shaft has inertia, dry friction and a viscous load. B turns
freely with bearing drag. The upper shaft speed and B's path on its rigid
arm are imposed. No force or displacement selects a side to hold slack.

Dimensions use the existing scene scale. In simulation units, linear density
is 1, gravity is 6, bending rigidity is 1.65, bending relaxation time is
0.012, linear drag per unit mass is 0.5 and sliding friction is 0.2. The
installed link rest length is 0.08% shorter than its share of the taut
circumference. The engraving gives no material or load measurements.
The wheel contact proxies reach the rope pitch line and the nodes have
radius 0.001. The remaining 0.003 tread allowance accommodates discretization
of the smooth rope. Individual strands, axial tracking, rope self-contact
and the operator's hand are outside the solve.

## Playback and checks

Run from the project root.

```sh
node scripts/bake-tightening-pulley.mjs
node --test tests/tightening-pulley.test.mjs tests/pulley-belt-geometry.test.mjs tests/belts-1-23-clearance.test.mjs
node scripts/check-loop-seams.mjs --ids=5 --all
node scripts/screen-body-intersections.mjs --ids=5 --samples=65 --out=artifacts/005-screen.json
```

- The bake compares steps of 0.0005 and 0.00025 seconds at 40 samples per
  second. Maximum differences were 0.00105 scene units per rope coordinate,
  0.00047 rad at the output and 0.00834 rad at B. At those samples the
  compliant contacts overlapped the inflated pitch proxies by up to 0.00040.
  Maximum link length error was 0.341% including initialization.
- The recording follows material past the crown and stores 281 frames of
  shape, travel and unwrapped wheel angles. A local correction keeps the
  fitted spline off B between nodes. The 10-second demonstration plays in
  5.5 seconds by default. The dynamic interval runs from 2.5 to 9.5 in
  simulation time. It blends from the steady taut solution before release
  at 3 and back after full pickup at 8.5. Playback normalizes the spline
  length to the installed circumference and accumulates wheel rotations
  and rope travel across cycles. The loop check found no jumps or pops.
- [Tests](../tests/tightening-pulley.test.mjs) compare live material positions
  and both bearing angles with playback through release and pickup. Over
  1,201 playback poses, the spline sampled 12 times per segment, less rope
  radius, cleared each tread by at least 0.00043. Sampled non-neighboring
  knots and actual strand vertices also cleared. The 65-pose body screen
  found no overlapping pairs. These checks cover sampled geometry only.
- The browser loads the [recording](../src/simulation/mujoco-tightening-pulley/motion.js)
  only on the 005 route. The live solver runs in Node for validation.
  An eight-second trial took about four seconds to solve on the review
  machine. Baked model updates in Chrome averaged about 2.2 ms over 240
  poses, excluding drawing.

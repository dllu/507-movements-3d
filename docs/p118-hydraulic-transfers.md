# Water transfers in movements 461–463, pass 118

GPT-6.3 Astra reviewed the three movements on 2026-12-28. I compared the initial views with the engravings and inspected the moving water in front, oblique and close views in the production loader. The [gutter record](well-scoop-gutter-review.md) and [chain and weir record](chain-weir-family-review.md) document the static sources. No official 2D animations were available for these three. All retain prescribed motion in Three.js. None uses MuJoCo or a fluid solver in production.

## [461 · Swinging gutters](https://507movements.com/mm_461.html)

The earlier cycle moved water up a 35.6° diagonal with only 12° of tilt. Its conserved lengths of water could pass through the bends without filling a box. The revised mechanism retains the engraved lattice, its central pivot, the two working depths and ten hinged checks. It tips 28° left-down and 55° right-down. Even the rear diagonals now tip about 19.4° downhill. The checks lift toward the receiving boxes after the corresponding run goes downhill. The seat, hinge pocket and relief for the back of the blade allow 78° of opening.

Brown describes open pipes at the top. The engraving shows a jet on the left and an open upper diagonal. I interpret the crossing as two separate pipes, like the others on the plate. The front pipe pours left on the first stroke. The rear one pours right on the second. This supersedes the hidden port and waiting load in passes 70 and 117. The second discharge is inferred. The plate shows only the left jet.

The bottom box takes water over its top rim. The dipping diagonal primes while immersed, before tipping down toward the first check. Each of the eleven receivers holds water between strokes. The mesh comes from the area below a horizontal plane in the rotating box. Water in transit is measured along each passage by its changing cross-section. A stream entering a box falls to the waterline or follows the sloping floor. Its volume counts toward the charge before it joins the pool. The jets start at moving rectangular lips and follow ballistic paths.

The 9.6-second cycle, drive angles, scoop details, valve timing, retained volumes, travel rates and short visible spray are reconstruction choices. This models a primed machine. The supply level is held fixed. Displacement of the pool by the moving frame, pressure, sloshing, entrainment, valve forces and leakage remain unsolved.

## [462 · Chain pump](https://507movements.com/mm_462.html)

The old cutaway clipped only the first plug of water. As the plug indices changed, a physical interval could switch material and section. Every plug now has the same half-cylinder with a planar front, and the metal wall shares that exact meridian. The pool has a socket for the submerged wall. The plug ends open at the pool and trough, with the surface openings following each disk.

One sheet runs from the round throat across the whole trough, over its lip and out along the bank. The spreading water thins to carry the mean displacement rate. Its streak speed follows the same rate. This smooths out pulsation. Pressure, slip past the disks, displacement by thin links and breakup at the lip remain approximations.

## [463 · Self-acting weir](https://507movements.com/mm_463.html)

The former elliptical stream faded in beyond the rectangular opening. The revised sheet begins on the inclined upstream face, follows the sill across its thickness and falls to the downstream surface. Four strips preserve the corners. The two pools and the sheet share matching open edges. The upstream water also follows the top of the lower leaf during the first part of opening, eliminating a thin folded wedge. The spray starts inside the moving impact footprint.

The 0.008 scene-unit inset at solid faces remains. The free stream uses the instantaneous head and gate angle. Travel delay during gate motion, turbulence and air entrainment are omitted. Streaks and spray are illustrative. The pool and moving sheet can differ in shading at the join.

## Checks and limits

- The [gutter tests](../tests/movement-461.test.mjs) check uphill motion and flap timing at 1,201 poses, balance the two paths over a cycle, and measure drawn box and passage volumes, waterlines, jet clearance and cycle closure at 481 poses. Every box exceeds 70% capacity when charged and falls below 30% when emptied. The tessellated passage tapers stay within 0.7% of a charge. The [crossing check](../tests/p117-water-seals.test.mjs) verifies the separating plate and disjoint outgoing strokes. The [65-pose solid sweep](../tests/well-scoop-gutter-solids.test.mjs) covers the flaps, walls, pins and supports. A separate 321-pose probe found no run-water vertices penetrating the conduit or moving flaps beyond 0.000002 scene units in 159,550 nearby point checks.
- The [chain tests](../tests/p118-chain-water.test.mjs) check the openings and cut faces at 129 poses and trace three lines of 225 rays along the outlet. In 310-pixel square browser crops taken one ten-millionth of a wheel cycle either side of two plug reassignments and the old reset phase, at most four colour channels changed by one 8-bit step per pair.
- The [weir tests](../tests/p118-weir.test.mjs) compare the actual open edges in opposite directions at 257 poses. They check the sheet corners, velocity and cross-section at 129 poses. The [working interface checks](../tests/chain-weir-interfaces.test.mjs) sample selected chain, disk, wheel, cylinder, trough and gate contacts.
- The [coincident-face screen](../scripts/screen-coincident-faces.mjs) reported zero visible conflicts and zero fluid seams at 48 poses per revised model. These checks cover selected contacts and sampled times. They cannot establish a pressure seal or continuous collision freedom. I also spot-checked 459, 460 and 464 visually. Their models and ledger ratings are unchanged.
- Display profiles were remeasured for the three models. Factory IDs and loading routes are unchanged.

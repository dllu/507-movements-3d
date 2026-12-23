# Water in the hydraulic movements, pass 116

GPT-6.3 Astra reviewed 430–468, 473 and 475–481 on 2026-12-23. The 47 comparisons cover water in machinery, including the liquid seals of the gasometers. See the separate reviews of [wheels and turbines](p116-wheels.md), [pumps](p116-pumps.md) and [water lifts](p116-lifts.md) for the individual fixes and limitations.

I compared the engravings with the opening view, a second phase and an oblique view in the production browser loader. The original 507movements.com pages mark the animations unavailable for 439–440, 444–447, 463–468, 473 and 475–481. The lift review records the animation and inferred tipping interval for 458. Dimensions, throw, spray and timing that Brown did not specify are reconstruction choices.

## Showing water

The existing solid and swept water meshes carry the colour. A light line follows each exposed surface on the section face. Colour changes with depth, with a few moving glints on upward-facing water. The level follows gravity even when a bucket tips. The weir, fountain and gasometers distinguish several levels within one connected volume. A pipe filled up to a piston does not get a free surface there. Streaks on flowing water follow travel time. The lighter current in the plan of 447 keeps the submerged anchor visible.

The playback clock drives the surface and the spray. The falling jets use one instanced set of drops per plume. Their paths use gravity and a small range of launch directions, with the long axis of each drop tangent to its flight. The end of a continuous core and the start of the drops share a breakup time. No particle interaction, scene copy, fluid solver or new physics runtime is involved. These movements remain scripted in production.

## Flow and containment

- [440](https://507movements.com/mm_440.html) previously assigned depth in proportion to fill. The same volume needs a different depth as the trough turns. The calibrated area at the stop is now the full measure. At each tilt the model solves the triangular or trapezoidal section for that fraction of the measure. The inlet ends at first contact with the pool, floor or divider. The prescribed draining interval can start with the outlet still uphill, so the visible fall waits for lip contact. It does not model transient sloshing.
- [444](https://507movements.com/mm_444.html) has separate water in the drive pipe and in the tank around it. The tank follows both sides of the curved elbow in section, with a conservative relief one pipe radius deep. The flow continues through the end wall into the ram. The high plume disperses above the tank. The check timings and air pressure remain prescribed. There is no simulated water hammer or complete return circuit.
- [445](https://507movements.com/mm_445.html) and [446](https://507movements.com/mm_446.html) share a continuous lower pool through the outlet. The inner return of the falling curtain closes under the film on the plate. The upper jet breaks into drops when the column rises. The cone still assumes axial symmetry.
- [463](https://507movements.com/mm_463.html) uses one capped sweep for the water passing through the notch. Its depth follows the head measured along the turned leaf. Gravity accelerates the sheet off the sill, its thickness decreases with speed and its splash follows the intersection with the tail pool. The sweep rewrites fixed buffers. Coupled gate motion and flood level remain prescribed.
- [464](https://507movements.com/mm_464.html) launches from inside the sectioned spire bore. The return paths fan away from the pipe and land in the trough. The air space, bowl, drain and foot keep the existing steady-play approximation. The slow depletion of the supply is omitted.

The remaining checks covered the valve and bucket in 439, the balance pump, press, jack and flexible main in 465–468, the tub seal of 473, suction and condensate in 475–478, and the moving bells and wet drum in 479–481. In particular the outer shells on 468 and 473 still conceal most of the water in elevation. Water displacement by every moving internal part has not been reconstructed. The earlier mechanical findings on 459 and 481 remain open.

## Verification

- [Water regressions](../tests/p116-water.test.mjs) measure both trough volumes and lip positions at 401 poses, follow the weir through 129 poses, check jet origins, sample the spray at 65 poses, and probe the ram tank on both sides of the drive elbow. [Column checks](../tests/oscillating-column-working-interfaces.test.mjs) include the changing water surface and the actual instance transforms of the drops.
- The [wheel](../tests/p116-wheel-water.test.mjs), [pump](../tests/p116-pump-water.test.mjs) and [lift](../tests/lift-water-containment.test.mjs) checks cover selected practical interfaces. The existing weir and pump clearance and coincident-face checks caught a shoulder overlap and coincident spray faces during development. The corrected cases passed on rerun. This is sampled evidence. It does not certify a pressure seal or continuous collision clearance.
- Rechecked production views with a single software-rendered browser page at a time. Compared synchronous and lazy model fingerprints for the catalogue in small batches, then repeated the affected range. Remeasured display profiles for the changed geometry.

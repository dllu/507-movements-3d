# Clock and escapement spring review

Codex reviewed 046, 277, 288–314, 320–321, 396 and 402 on 2026-12-30. I screened Brown’s engravings, captions, status evidence and the production geometry. None has a reference animation in `src/data/source-animations.json`. I compared the six movements with visible springs against their engravings in Chrome, including opening, displaced and oblique views. I repeated the visual check after the final hook and backing changes. Distances below use model units.

## Changes

- **[290](https://507movements.com/mm_290.html)** had a rigid extension of frame K pivoting at the chops. Suspension C now bends with a fixed root and a guided end seated in K. Its small deflection follows the original ±1.8° swing. The tooth and pallet solution remains unchanged, including its substantial free drop.
- **[291](https://507movements.com/mm_291.html)** had A pivoting at block b and the light leaf hinging at hook k. A now bends between b and stud i. On return the full light leaf bends from i while k backs it on lift. A 3,201-pose projected sweep found zero overlap area between the passing leaf and the discharging stud or lip. The strips seat slightly inside the stud. The stop reset and wheel drop still use the inferred timing from [pass 115](p115-early.md).
- **[313](https://507movements.com/mm_313.html)** had a gold leaf changing length from 1.774 to 1.910 as its tip followed V. D stretched 0.6% and stopped 0.049 short of the clamp. Continuous strips now preserve each interval, with total lengths 1.802666 for TV and 3.679961 for D. D reaches the block and ends inside the moving pipe, allowing up to 0.022 relative motion inside the socket. The pipe now reaches TV. The rigid backing arches around TV as drawn. On return the measured clearance to V determines the bend and timing. The middle bows inward as the tip slips down. Contact spans cycle phases 0.75038–0.75873. V still approaches earlier on the acting swing than the nominal five-degree unlock interval. The wheel, banking and impulse schedules are unchanged.

Over 2,001 evenly spaced poses of 313 the minimum projected distances from the circular surface of V to the rendered TV and backing outlines were 0.00114 and 0.01781 respectively. D stayed at least 0.053 outside the wheel tip circle. The separate detailed pass around both encounters checked all TV segments against V’s axis, with minima of 0.107 acting and 0.110 returning. The TV and backing roots share the pipe. These checks cover the named pairs. The spring profiles are inferred geometric constraints. Restoring forces, slip, dynamic rebound and passive release remain unvalidated. The [313 MuJoCo experiment](chronometer-313-return-review.md) remains validation only. None of these three uses production physics.

## Unchanged

- **046** uses the fixed-length ribbon from [the fusee review](p109-f1-review.md). Across 129 winding poses, relative length error stayed below 2 × 10⁻¹¹ and the sampled radial gap one turn apart exceeded 0.037 after subtracting ribbon thickness.
- **277** already bends both leaves from fixed roots. The dog clearance and moving stirrup eye checks passed again. The cropped mainspring continuation remains inferred.
- **321** already preserves the length of the maintaining spring as the anchors move. The relative error stayed below 4 × 10⁻¹⁵ across 129 poses.
- **288–289, 292–310, 311–312, 314, 320, 396 and 402** have no other independently deforming visible spring. The return bias in 308, fly coupling in 310–311 and watch restoring forces are idealizations. The going barrel in 320 shows a weight drive.

## Regression checks

`tests/escapement-springs.test.mjs` measures the root faces, invariant material intervals and curvature of C, A and the light spring across 401 poses, then checks D, TV, the rigid nose and V through both encounters. The focused suites also cover the original contact, wheel, lock, impulse, strip and winding constraints.

```sh
node --test tests/{escapement-springs,early-escapement-beats,plate-escapements,free-escapement-solids,chronometer-return-contact,fusee,movement-277,movement-313,movement-321}.test.mjs
```

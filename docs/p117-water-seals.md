# Water continuity and Hero’s fountain, pass 117

GPT-6.3 Astra reviewed nine movements on 2026-12-26. I compared the browser renders with Brown’s engravings at the opening pose and from oblique angles at other phases. The source records for [445–446](lane7-hydraulic-misc-review.md), [455](old-rotary-pump-455-contact-review.md), [461](well-scoop-gutter-review.md), [463–465](p116-water.md) and [479–480](gasometer-family-review.md) describe static references. No official 2D playback was available for these nine. All retain their scripted production motion without MuJoCo or a fluid solver.

## Hero’s three-vessel fountain

In [464](https://507movements.com/mm_464.html) each water body was already continuous. The shader carried the upper water level down through the submerged mouth, so the front of the bowl and the lower reservoir showed a rectangular stripe under each pipe. The new shading gives connected water below the lip one depth reference. The change of level takes place inside the tube, with the lateral boundaries inside the metal. The backing has a darker finish and no sharp projected pipe shadow. The jet, held levels and assumed pressure losses are unchanged.

The rectangular hollow in the lower casting had cut through both curved shoulders above the waterline. The air chamber could vent even though the triangle mesh of the metal had no open edges. The inside now follows the parallel arcs of the outside wall from each leg to the foot. The left air passage and the submerged right drain stay open. I inspected the bowl and drain from above and to the left, both shoulders from below and the complete casting from the initial camera.

## Other water paths

| Movement | Correction | Remaining assumptions |
| --- | --- | --- |
| 445, 446 | The orifice and the annular landing of the sheet have matching open edges in the tanks. The jet narrows smoothly into the rising cone. Only the visible half of the falling water is built. | The contact radii stay fixed as the axisymmetric profile changes. The section is open toward the viewer. Spray breakup is illustrative. |
| 455 | The annulus reaches into the middle layer of the casing. Open circular rims join the pipe water to the square ports. | The pump is primed, with prescribed streak speed and no pressure or leakage solution. |
| 461 | The waiting parcel clears the shared outlet before the other parcel reaches it. The two portions retain their original volumes. The pool has openings around the post feet. | The shorter transit time is inferred. Scoop entrainment and valve forces remain prescribed. |
| 463 | The head transition follows the moving lower leaf. Water below its toe changes tint smoothly across the passage. | Gate motion and discharge remain prescribed. |
| 465 | The return stream and well meet on one open ring at the contracted stream radius. | The return path is inferred and the landing is steady. |
| 479, 480 | The change from one common tint to separate levels follows the underside of the moving bell and ends below the inner waterline. In 480 the central sleeve clearance stays at the outside level. | Fill and withdrawal remain quasi-static. |

## Evidence and limits

- [Fountain tests](../tests/movement-464.test.mjs) probe the rendered casting at 193 positions per shoulder. The original failed the wall-thickness check. The revised wall keeps the centreline at least 0.054 scene units inside the metal for a nominal thickness of 0.11. The selected fountain interfaces also passed [33 sampled poses](../tests/fountain-balance-interfaces.test.mjs).
- [Water regressions](../tests/p117-water-seals.test.mjs) compare actual rim edges on the two halves of each join, check 721 poses for shared-pipe occupancy and check the moving gate and bell uniforms at 65 poses. The [oscillating column checks](../tests/oscillating-column-working-interfaces.test.mjs) found approximately 0.004 minimum sampled clearance over 18 poses. [Gasometer](../tests/gasometer-working-interfaces.test.mjs) and [weir](../tests/chain-weir-interfaces.test.mjs) tests cover selected working interfaces.
- I screened 430–468, 473 and 475–481 for coincident faces. At eight poses per revised model the [screen](../scripts/screen-coincident-faces.mjs) found no coincident faces at the repaired joins. Two very small overlaps remain between neighbouring spray strands in 446 and 464, with reported areas of 0.00004422 and 0.000005127 square scene units. The wider scan also includes spray, thin films and the previously recorded small riser sliver in 453. This check cannot detect a shader boundary or certify a pressure seal.
- The nine movements were remeasured for display. The half-section changed the front bound of 445 and 446. The change for 461 is floating-point rounding. No factory routing changed.

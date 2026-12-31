# Pass 123 · Engraving comparison, 331–507

Reviewed all 177 opening views against their corresponding local engravings, with the status rows, captions and prior family notes alongside. Chrome rendered the production asynchronous engine at 560 × 504. Each sheet held up to 15 source and opening pairs. The checks covered which parts appear in front, how bends and bosses meet their pivots, where each grip ends, and how much of the mechanism the camera shows. Full-stroke contact checks below cover selected interfaces only.

## Corrections and evidence

For each change I compared the engraving, previous opening, revised opening, two later poses (1.5 and 3 seconds) and a rotated view (0.85 radians). The local sheets are `artifacts/p123/late/NNN-review.jpg`. The source pages for these seven supply static illustrations. Dimensions, occluded edges and timing remain reconstructed. The movement laws remain scripted.

| Plates | Engraving evidence and correction | Checks and remaining limits |
| --- | --- | --- |
| [404](https://507movements.com/mm_404.html) | The strip disappears behind two rounded standards. Each now sits against the front face of the base with three rivet heads. The fixed axle spans the bored cheek and the roller behind it. | Across 257 poses the cheeks remain in front of the strip and rollers with over 0.09 depth clearance. Retained the [existing bar and roller contact solve](cyclograph-403-404-review.md), prescribed bend, separate feet and simplified thrust pad. |
| [448](https://507movements.com/mm_448.html), [450](https://507movements.com/mm_450.html), [451](https://507movements.com/mm_451.html) | Two joint holes are drawn, with only outline or shading at the knob. Each bar now bends down and turns back out to a solid end. A common normal offset gives the tapered width. The 448 and 451 shoulders arch high enough to pass the rim at full depression. | Preserved pin centres and linkages. Minimum sampled bar-to-cylinder gaps over 65 poses were 0.0395, 0.0338 and 0.0370 model units respectively. The retained pump proportions require a higher shoulder on 448 than the print. |
| [454](https://507movements.com/mm_454.html) | The left grip drops below the pivot and tapers to a plain tip. The other arm arches over the chord and has a bored eye centred on the rod pin. | Reducing the foot depth from 0.76 to 0.68 leaves 0.025 at the closest of 65 sampled poses. The pillar remains straighter than the print and the joint spacing is unchanged. |
| [492](https://507movements.com/mm_492.html) | The lower arm emerges from behind the standard, steepens, then sweeps back out towards the eye. Two tangent cubics meet at plate pixel (319, 337). The pull rope now folds through the eye and follows its centre. | Checked six transverse sections of the arm, rope through the opening and rim clearance at 21 poses. Retained [prescribed release and reset](boat-detacher-contact-review.md). The fold represents a tied end with a taut lead. Knot friction and gravity remain unmodelled. |
| [500](https://507movements.com/mm_500.html) | The face has a crossed fork at the upper left and a second fork opposite. Both turn together over 16 full graduations. The unloaded hand now points from (177, 209) towards (95, 135). | Confirmed the two open tips, initial direction, scale, sector and pinion law, and roughly 210° sweep. Zero pressure at the engraved angle is inferred. A single central cutaway still combines the face and section. |

The classical contour extractor supplied the visible outlines at one-pixel simplification for 448, 450, 451, 454, 492 and 500. Smooth centre curves, concentric bores and round heads reconstruct the hidden portions. Earlier readings of the pump knobs as rings and 492 as a constant-radius arm are superseded.

## Complete opening review

| Plates | Observations and follow-up |
| --- | --- |
| 331–345 | Compared beam linkages, crosses and cylinder sections. 331, 333 and 335 show more stroke hardware beyond the printed crop. Kept 341's radius link behind the beam to M per its motion reference. The diagonals in 342 cross in the expected order. |
| 346–360 | Checked slots, hammer, governor and orbit supports. Shoulders on 349 and the hammer toe on 353 are plain. 354 shows the rear yoke through a translucent disk. Orbit framing reduces 355, and 357's casing partly masks its gyro. |
| 361–375 | Checked roller orientation, crossed members on 365, wavy rods on 367 and sector gap on 371. The deliberate gap and previously accepted 370 presentation remain. |
| 376–390 | Compared operator, saw and press poses, rotation planes and belt crossings. The initial **383** view showed low contrast between brush boards and end cheeks. See the [main report](p123-engraving-review.md) for the follow-up. 386–387 combine the printed alternate positions into a single sequence. |
| 391–405 | Checked saw frame, valve sections, tools and guides. 391 allows overhead travel, 393 opens on the other side of its crank and 395 combines two views. 404 corrected above. |
| 406–420 | Compared instrument arms and the visible order of pinions and racks. 411 omits the drawn hands. 419 opens inclined. The hand on 420 extends below the print's crop. |
| 421–435 | Checked valve sections, packing, steering guides, wheels and flow layers. Retained 429's accepted oblique view. Moving water partially masks fine vanes in 434–435. |
| 436–450 | Compared chute, scroll, nozzle, bucket, weights, oar and pump handles. 442–443 use inferred perspective. 447 opens with its oar higher. 448 and 450 corrected above. |
| 451–465 | Checked valves, bellows, bucket paths and gates. 451 and 454 corrected above. 463 combines alternative gate poses and 465 uses a simplified operator. |
| 466–480 | Checked the lever behind 466's ram, 468's combined view, U-frame, crossed handles, trap sections and bell placement. **471** has a linkage that is difficult to distinguish through the cylinder. |
| 481–495 | Compared blade and sail profiles, wheel and pawl depth, links and bed. 485 simplifies sail taper, 490's wheel is nearly edge-on and 495 remains unsectioned. 492 corrected above. |
| 496–507 | Checked roller, brush, gauge and orbital silhouettes. 500 corrected above. Full-orbit framing makes **504** small, and 507 shows several gears nearly edge-on. |

Local comparison sheets are named for each range's first number, starting with `artifacts/p123/late/331.jpg`. Remaining differences above are visual observations. Existing contact and simulation qualifications continue to apply.

## Reproduction

All 108 tests passed across these 14 files. For the seven changed IDs the loop screen found no seam or mid-cycle pop above tolerance. The three-phase connectivity screen found no detached component, open end or overhanging lip. It also reported close pairs including deliberate pin clearances, and a small attachment patch at 448's existing barrel-to-spout joint. The four-phase coincident-face screen flagged two small patches on unchanged parts, inside 454's delivery branch and between 492's tongue and rounded tip. These remain for follow-up.

```bash
node --test tests/{movement-{404,448,450,451,454,492,500},curved-plate-bars,lift-pump-working-solids,force-pump-working-solids,flexible-pump-452-454-solids,cyclograph-contact-solids,boat-detacher-contact,elastic-gauge-working-solids}.test.mjs
node scripts/check-loop-seams.mjs --ids=404,448,450,451,454,492,500
node scripts/screen-disconnected-parts.mjs --ids=404,448,450,451,454,492,500 --phases=3 --out=artifacts/p123/late/disconnected.json
node scripts/screen-coincident-faces.mjs --ids=404,448,450,451,454,492,500 --out=artifacts/p123/late/coincident.json
```

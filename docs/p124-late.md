# Pass 124 · Side views of movements 331–507

Reviewed all 177 openings in Chrome against their source-facing views, with a +90° turn and a −60° turn elevated by 0.26 rad. A turn around the viewer's up axis can still give a plan view on some plates, so the raised view also matters. Checked the status rows and earlier evidence, then compared the six changed assemblies directly with their engravings and with two later poses. The dimensions below are inferred in scene units. Front outlines, joint locations in the drawing plane and motion laws are retained. All six use scripted motion.

## Changes

| ID | Observed depth and correction | Clearance and remaining limits |
| --- | --- | --- |
| 348 | Rod B stood .260 ahead of the disk. The gap is now .018. Both slide pins shorten from .673 to .377 and the rear shaft from .860 to .445. | Pins extend .025 through both rod eyes. The rear shaft projects .045 past its bearing. The plate still crops rod B. |
| 405 | The rule floated .590 above the board. Its underside now sits .375 above it. The rule is .100 thick, the two bored collars seat in the board, and the anchor bridge is shorter. | Lowered the entire helical cord by .202, preserving its .200 rise and leaving .035 below the rule. At this pass the visible cord varied from 2.728 to 3.201 for an ideal 2.650. [Pass 130](p130-cords.md) fixes its length. |
| 406 | The square stock's depth falls from 1.024 to .441, the blade from .160 to .092 and the straightedge from .410 to .140. The blade underside sits .350 above the drawing. | Two thread planes stay .080 apart, with .015 clearance at the focus pin as the second leg passes. The pencil and anchor are shorter. The finite wrap and tension remain approximate. |
| 419 | Both attachments projected .610 ahead of the posts. Moving the posts toward the front of the shoe and shortening the pins, wheels, stubs and base reduces the total depth from 2.010 to .948. | Each attachment is .391 long and reaches .018 beyond its cord. The rod clears the wheels by .028 and .018. Rear journals remain implicit. [Pass 130](p130-cords.md) resolves the varying total length. |
| 487 | The wheel shaft projected 1.210 beyond the hub on the unsupported side. It now reaches .090 past the hub and .080 past the rear bearing, reducing overall length from 4.000 to 2.770. | Both inboard journals remain. The spoke, rim and float dimensions and the original animation's rigid 15 rpm motion are unchanged. Water loading remains schematic. |
| 505 | Arm D stood .290 in front of the ring. Moving it down to .086, shortening the stud and sleeve and fitting one headed planet pin reduces assembly depth from 1.700 to .762. | The arm clears the hubs by .030, the pivot boss by .018. The sleeve now has radius .160 through the .161 sun bore. C remains fixed as in the animated reference. Loaded backlash is unresolved. |

## Full visual sweep

| IDs | Reasons to retain other depths and follow-up |
| --- | --- |
| 331–342 | Close bar spacing. 332 carries its rod behind the vessel and 336 bridges slotted travel. The wall in 340 and plinth in 342 account for much of the fixed depth. |
| 343–354 | 343's long lugs bridge the frame and cylinder. Successive moving planes at the crank boss, connecting rod and radius rods have only .020 and .040 gaps. Reducing that offset would require checking the crank box and guides together. 346 has rods on both sides and 347 a blade between pulley and ring. Checked 348 above, 349 in plan, 350 through the fork and 351–354 across their racks, drums and follower grooves. |
| 355–366 | Gimbals, casings, traversing rollers and drums use their width. The shaft and drum in 360–361 preserve the band tracks. 365 has a crossing. |
| 367–378 | Closely spaced links, bevels, gimbals and treadle disks. The pan, horse, operator wheels and workpiece bed in 375–378 have substantial working spans. |
| 379–390 | Press frames, hinged mirror, 383's rolls, 385's door rods and weight, 387's quay, 388's feed and 390's two band planes explain the visible spacing. |
| 391–402 | Saw guide, apron and valve passages occupy the depth. 395–397 are compact. Retained 400's cam shaft and the spring and balance planes of 401–402. |
| 403–414 | 403–404 already close. 405–406 above. 407 needs a winding peg. Checked 408–409's pivots, 410's plank, 411's drum, 412 in plan, 413's drawn spindles and 414's tapered gear. |
| 415–426 | Drum and rocker clearances, 417's moving crank, 418's cutaway, 419 above, 420's bell and 421–426's chambers. |
| 427–438 | Packing glands, water inlets and bucket spans. Checked 434–435 in plan, 437's scroll and 438's broad wall. |
| 439–450 | Winch, buckets and flume have working width. 441's hubs extend to the discharge, 442–443 have screw bearings. Fluid, boat and river account for much of 444–447. The pump handles sit near their joints. |
| 451–462 | Pump sections, bellows, short arm journals, bucket wells and 461's interleaving transfer. 462 has room for runout. |
| 463–474 | Gate and press thickness, operator, lateral pump arm, 470's casting, 471's rear linkage, press, pulley and vessel. The linkage in 471 remains hard to see. |
| 475–486 | Sectioned tank, valves, bells and meters. The diaphragm case, helix and windmill explain 483–485's depth. 486 is a plan view. |
| 487–498 | 487 above. The side engraving of 488 explicitly shows its long shaft and end nut. The blade frames, steering shaft, capstan, hook, strops, lifting stones, gears, rolls, blower and tube retain working depth. |
| 499–507 | Meter cases, thin 501, distinct gear planes on 502 and bevels on 503. 504 still frames the full orbit. 505 above. 506–507 retain vertical shafts. |

## Checks

100 passing tests in the movement suites for 348, 405, 406, 419, 487, 488 and 505 and the six suites `double-traverse-groove-solids`, `hyperbola-finite-cord`, `drawing-template-working-solids`, `dead-socket-cradle-solids`, `marine-rotor-working-solids` and `epicyclic-family-clearance`.

Another 50 passed across 502–504, 506–507, contact, geometry and support tests. Since 505 shares two source files with these models, reran `review-503-504-contact-solids.mjs` and `review-compound-epicyclic-teeth.mjs`, including 507's slow bevel window. All five 33-pose samples retained identical measured gaps and zero penetrations. Only the source fingerprints changed in both reports.

Ran `screen-production-intersections.mjs` at 65 samples on the six changes. 348, 487 and 505 reported no pairs. 405's pencil touches its drawn trace. 406's pencil enters the rendered line by up to .0106 and its cord joins overlap at the knot, loop and stud. Straightedge contact was within 4e−9. 419's cords terminate inside their anchor pins. Those joins are illustrative. The screen checks relative motion against closed meshes at sampled times and omits rigid internal fits.

The same six passed the coincident-face and loop seam thresholds. The disconnected-part screen flagged the drawn curves on 405–406, including 405's opposite branch, and a gap between 348's slide and the shank. The rounded cap completes that split eye. The two pins span both eyes and clear the bores over 129 tested poses.

Local evidence in `artifacts/p124/late/` includes the 15 numbered comparison sheets (starting every 12 IDs), test logs, JSON screens and `NNN-review.jpg` for each change. Each review sheet shows previous views above the revised ones, followed by the plate and two later poses.

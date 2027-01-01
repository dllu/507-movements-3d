# Pass 128 · Arm and lever outlines, 252–507

Compared the 256 opening views with Brown's engravings and the earlier status evidence. Looked for bumps from overlapping circles, pinched roots, doubled edges and abrupt changes of direction at eyes. Rechecked all 13 changed models in production Chrome at the opening and at 1.2 seconds with the camera turned −0.76 rad and elevated 0.18 rad. The local sheets in `artifacts/p128/late/` contain the paired survey, with separate front views for the six depth revisions in `other.jpg`. Files `aNNN.jpg` show the previous and revised views with the engraving.

## Changes

The [tangent profile helper](../src/simulation/tangent-profile.js) locates straight shoulders and circular returns about the existing journal axes. Fillet radii and the hidden parts of outlines are inferred. These changes retain the scripted drives, including the animation references for the parallel motions, traverse and fixed-ring planetary train.

| ID | Correction | Limits retained |
| --- | --- | --- |
| 286 | The toe now has a heel concentric with its shaft, a hollow underside and a rounded nose. A small blend within the first working facet keeps the tip inside the full-lift envelope. | The original follower stroke and dwell timing remain. The active shoe gap stays below .00006 in the 513-pose test. Valve loading is prescribed. |
| 303 | Rebuilt the baked D–C–E plate with a broad crown and smooth throat. The four shoulder curves meet the straight arms tangentially. | Brown's crown is flatter. The locks and impulse flats retain the previous law. The generator's 12,000 intervals leave .00113 minimum clearance after a travel allowance. Impact and friction remain open. |
| 332–333 | The cropped marine lever now touches A and the end eye tangentially. On P–M–W the two tapers meet M without a protruding disk. | The 332 stroke remains shortened to fit. The inferred 333 rod still hangs free past the crop. |
| 335, 337–338 | The tapered beams now run tangent to their end eyes and central fulcrum. | The hidden arms and bearings are inferred. 338 keeps the source animation's shallow opening angle. |
| 340 | The beam runs tangent to boss B. The joggling pillar flares into both bored eyes. | Retains the shorter angular sweep and residual lateral drift. |
| 350 | A single plate replaces the two slot loops, overlapping rectangular necks and boss. The narrower shank flares into C and the lower loop, eliminating the previous lips. | The slot centres and full stroke are unchanged. Pin O still stands alone as requested in pass 107. |
| 390 | Tangent returns on all four sides of fulcrum a remove the notches at the straight lever. | Band fastening and pawl timing are unchanged. |
| 401, 416 | Both treadles now flow into their pivots and pitman eyes. Crank B in 416 has matching returns at its boss and pin. | Spring shape, pin paths and prescribed torque remain as previously reviewed. |
| 505 | The sides of arm D blend into the central eye and carried planet eye. | Retains the short concentric sleeves, 14/11/36 ratio and inferred backlash. |

## Rest of the survey

| IDs | Observations |
| --- | --- |
| 252–271 | Checked catches, forks, pulley edges, screw stands and lever eyes. Retained the functional hook corners, toothed grooves and existing flares. Rope terminations are a separate review. |
| 272–291 | 286 above. Kept the dog and latch faces, slot lips and escapement tips that set release and pickup. |
| 292–311 | 303 above. Sharp steps on the other pallets and wheels correspond to working faces. 309–311 retain the gravity-arm arrangements. |
| 312–331 | 312's separate arms still meet under a pin where the plate shows a wider bridge. Joining the moving arms would change the mechanism. Checked the flat spring roots, pointer, rulers, connecting rods and yokes. |
| 332–351 | Corrections above. Kept 334's working teeth, the guided lever and slots on 336, 339's cast openings and the existing cranks and forks. |
| 352–371 | Checked wipers, arches, crossed links, gimbals, roller posts and gear centres. The scalloped bars in 367 are drawn that way. |
| 372–391 | Checked treadles, frames, press corners, hinge stems and eccentric. The abrupt lever shoulders on 390 stood out. |
| 392–411 | Checked saw and rocker links, pawls, compass legs and drawing tools. The winding peg and raised drawing guides retain distinct edges. |
| 412–431 | 416 above. Kept the wrench tips, spring seats, bell hammer and working port and packing edges. |
| 432–451 | Wheel buckets, nozzle lips and water passages retain their section changes. The pump handles retain their earlier curves and drawn end knobs. |
| 452–471 | Checked pump beams, valve flaps, well levers, scoops and press frames. The 471 linkage still partly hides behind the cylinder. |
| 472–491 | Checked bell legs, taps, counterweights, meter levers, sails and propeller roots. The stepped shaft in 488 is explicit in the engraving. |
| 492–507 | 505 above. Kept the 492 release profile, lifting jaws, scroll and dial levers, and the 506–507 bearing forms. |

## Verification

The [outline tests](../tests/lever-shoulders.test.mjs) check a single net turn, absence of duplicate vertices and the local turning angles of the extruded contours. Apart from the two cut ends on 332 and 390, turns are below 3° per segment, or 5° on the tight nose of 286. [303](../tests/movement-303.test.mjs) separately checks the crown, throat, lock radii and four intentional corners per pallet. The finite pin sweep of 350 covers 129 poses.

All 234 focused tests passed across the movement, outline, contact and working-solid suites. Rebuilt the shared gear validations for 503–504 and 506–507, including the 507 slow bevel window. Only source fingerprints changed.

At 65 production poses per change the relative-motion screen reported zero penetration for solid and coaxial pairs. No flagged coincident faces, loop seams or mid-cycle pops. Deforming joins are reported separately, including the two fastened bands on 390 and the spring attachments on 401 and 416. The disconnected-part screen also sees the intentional follower separation on 286, the cropped cylinder in 338 and unsupported O on 350. Its pin warnings include the old R and E assemblies on 333 and 335 and the space behind the moving lever in 350. These screens do not establish continuous contact or cover every static fit.

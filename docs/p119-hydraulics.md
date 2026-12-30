# Water pickup, transfer and discharge, pass 119

GPT-6.3 Astra reviewed 49 movements on 2026-12-30. The starting set was the [47 water reviews](p116-water.md), including the [vessel seals](p117-water-seals.md) and [recent transfers](p118-hydraulic-transfers.md). Checking the catalogue and rendered geometry added the tide ladder and the two-temperature machine. I compared the Brown plates with the production loader before and after the edits, including the opening view and oblique views at different phases. The gallery and close-up captures stayed outside Git.

- [430–438, wheels and turbines](p119-wheels.md) covers the race, vane passages, matching impact openings, rotating loads and spray.
- [439–443 and 457–460, lifts and measures](p119-lifts.md) covers submerged pickup, tipping direction, payload, well cutaways and receivers.
- [448–456 and 465–467, pumps and pressure machinery](p119-pumps.md) covers valve passages, changing columns, elbows, tint and pressure returns.

## The right scoop in 461

The former ramp controlled the quantity picked up independently of immersion. Consequently the submerged receiver could look mostly empty. The lower right box now opens around its upper outside corner. The height of its retaining sill follows from the charge plus the residual volume and the angle at emergence. I infer the shape of this opening and the two separate water paths from Brown's section.

The loading calculation clips the tilted rectangle at the actual horizontal pool level. A short entry ramp represents the initial rush over the sill. On full immersion the water occupies the entire cavity and takes the pool's waterline for shading. As the scoop rises the excess returns to the pool, leaving one charge above the sump. The neighboring closed receiver takes its charge through the already primed diagonal during descent. It has no second open intake.

I inspected the right end around entry, both sides of the extreme and emergence. The [461 tests](../tests/movement-461.test.mjs) measure the drawn pickup volume at 500 poses and compare all the loads and the water in the runs against the inventory across 481 poses. The water surface, box shape and prescribed swing drive this reconstruction. It assumes a constant pool level, freely vented pickup, and no slosh, displacement or velocity-dependent losses.

## Other sections and discharges

| Movement | Inspection and result |
| --- | --- |
| 387 | Replaced the floating shallow layer with water down to a stationary bed, cut to the wharf recess. Retained the official schematic's travel and fall, dwell, rise and dwell proportions with the existing easing. The bed and construction depths are inferred. |
| 444 | The sectioned rectangular feed shares its landing with a notch in the head pool. The drive pipe has open ends and reaches an opening in the ram water. The roof and neck continue to the matching half-ring at the bottom of the globe. The level calculation retains the nominal spherical pressure volume. The check disk and submerged riser displace no extra water in that calculation. |
| 445–447 | The upper channel, lower channel and ferry river now carry moving streaks on their existing boundaries. The falling column, cone, sheet, changing crown and ferry motion retain their earlier timing. The spray represents the heave of the checked column. |
| 462–464 | Rechecked the chain riser at plug handoff, continuous trough and bank, tilted rectangular gate, fountain pipe openings and enclosed foot. Retained the earlier geometries. The prior plate and water tests still pass. |
| 468 | The swiveling pipe sections have visible bores and plugged tow ends. There is no running water in the drawing to transfer across a joint. |
| 469 | The two cisterns now stand 0.006 inside their backs, ends and floor. Each has a stationary free level with glints on the top. The temperature and bubble cycle remains an illustration of Brown's proposal. |
| 473 | The bath and the interior of the descending bell use separate water levels. Their depth shading joins below the moving rim. The opaque coopered barrel is retained. |
| 475–476 | Each spill is one continuous half-revolution from the actual bore to the underside and over the crown. Suppress the top disc during flow. The spill dies before the primed column falls back. Checked startup, running, spill collapse and recession including all three cloned cutaway materials in 475. Entrainment, breakup and the time between steam cutoff and recession are prescribed. |
| 477–478 | Connected the seat, falling film and outlet of 477. Bent the discharge of 478 from the open pipe end through the contracting clearance. The temperature schedule, film thickness and direction of wetting are inferred. |
| 479–481 | Rechecked the gas holders' inside and outside levels, gap below the skirts, sleeve opening and horizontal drum waterline. Retained the connected water sections and the simplified stationary bath in the meter. No transient chamber displacement is solved. |

I also checked related source plates and scenes for the governors 162–163, atmospheric beam pump 342, steam apparatus 395 and 474, gas regulator 482, and 484 and 487–489. These have dry mechanisms, hidden contents or a different working fluid. They introduce no additional visible water transfers. In particular, 474 keeps its opaque boiler.

## Verification and scope

The common [stream implementation](../src/simulation/water-stream.js) uses paired vertices at each rectangular corner for flat faces and continuous texture coordinates. Round pipes retain circular sections. Current on 441–443 and 445–447 is sampled on the original surface, avoiding submerged duplicate meshes. None of these 49 movements uses production MuJoCo. All use kinematics or analytic motion and inexpensive water geometry.

- Ran the individual movement suites for all 49, the four pass 119 suites and earlier water, opening, stream, coincidence and selected mechanical checks. The [shared tests](../tests/p119-water.test.mjs) measure edge matches, normals and animated uniforms, as well as liquid levels, through-flow and shutoff. Remeasured display bounds and speeds.
- Sampled coincident faces at eight phases, with family reruns after corrections. Remaining reports include spray strands in 446 and 464, thin films and spray around the wheels, and small solid contacts or slivers at 430, 443, 454 and 457. The water joins reviewed here show no residual dividing planes. This is a sampled visual and interface review. Existing mechanical qualifications, including the open issues on 459 and 481, remain in the ledger.
- The two-period loop check at 120 steps reported no mid-cycle pops. It reports a hold for 445 while the jet is steady and the current still advances in the shader. It also tracks individual plug indices in 462. I compared the rendered riser at phases 0.50042 and 0.50044, straddling reindexing. The normalized pixel RMS difference was 0.0018. The visible waterline and tint remain continuous. No change to the validator was needed.

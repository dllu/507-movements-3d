# Pass 128 · Belts, outlines and tied rope ends

Codex (GPT-6), 31 December 2026. Reviewed the opening silhouettes across **507 movements** and changed **45**. The survey used the engravings, prior front-view sheets and the later revisions where those differed. A traverse of the production scenes inventoried open laid lines, labelled anchors, hooks, eyes and circular fittings. I checked candidate attachments against their construction and the plates. The survey can miss details hidden behind other parts or visible only in motion.

## Belt spans and outlines

* [011 and 243](p128-belts.md) now rotate the ribbon about each straight span between its two pulley tangents. At the middle of either quarter turn in 243 the belt is at 45°.
* [075](../public/engravings/mm_075.png) keeps the narrow parallel sides of D and C. Short tangent fillets lead into the original bosses. A 49-pose production check found no moving solid or coaxial penetration. The fillets make no change to the contact model, inertia or prescribed stroke.
* [251](p128-251.md) has clean horn crests, fillets on each side of the pivot bosses and two independent leaf springs. The motion checks include release, full lift and recapture.
* The [second half of the catalog](p128-late.md) yielded thirteen more changes, including 303's crown, 350's slot transitions and 505's carrier.

In 001–074 the conspicuous changes of section around pulley cheeks, forks, shaft collars and gearing usually separate different parts. The shoulders on 050–051 belong to the fork and shaft. In 076–150 the tips on 076 and the transitions around the roller and pin in 149–150 carry working contacts. In 151–234 I retained the separate bearing or contact faces around 181–184, the bored ends in 187 and 189 and the roller on 218. For 235–250 I checked the revised ratchet and stop profiles, including the depth views. The working undercuts and clearance steps remain. No smoothing was applied across an entire mesh or to ratchet teeth.

## Rope ends

[Shared geometry](../src/simulation/rope-eye.js) draws a three-strand bight through an eye, a short tucked tail and four turns of smaller cord. The free span starts at the binding. Its material coordinate still counts from the ideal anchor, so the transmission retains its original payout. A return around an axle encircles the axle itself. A cord through a plate can instead end in a stopper on the far side.

| Movement | Bearing or fastening |
| --- | --- |
| 013, 014, 016–023 | Lower and upper block eyes, suspension rings and load eyes. In 014 and 018 the loop follows the inclined lead around the stock. In 017 it encircles the axle collar. The counterweight eye in 023 is transverse. |
| 154 | Extra depth through the lever cheek and a round, open weight eye above the shank. The production player still uses the recorded MuJoCo positions. |
| 244 | The four pan cords meet at one binding below the hanger eye. |
| 247, 251, 261, 271, 282 | Sounding rod, pile driver, two weights and the slotted-lever counterweight. Removed the sphere on 247 and replaced the weight's ball fitting on 282 with an eye. |
| 278 | The lead turns through the hole in b and ends in a stopper behind it. The turn follows the first length of free rope during the collapse. The MuJoCo bake still ends at the mouth of the hole. |
| 321, 492 | Kept the existing through-eye paths. Wrapped the splice on 321 and the release line and strop on 492. |
| 359 | The crossbar ends have real bores and two stoppers underneath as drawn. The spindle tie and free leads were raised equally so winding length and stroke remain constant. |
| 407 | The pencil occupies the collar, so the cord turns around the collar. |
| 439, 457–459 | Bucket bails and the counterweight in 439. The bindings turn with the handles in 457 and 458. In 457 the handle rise changed from 0.40 to 0.47 to clear the tipping rim. |
| 473, 493, 494 | The bell suspension eyes, lifting shackle and upper strap. |

Preserved free hauling ends, closed ropes, hook-to-eye joints, solid pin fastenings such as 159 and 415, the existing return on 160 and the turns around the manual levers in 473. Short stubs and shared bores in the historical drawings rarely specify the exact knot. The reconstructed ties illustrate how the line is held. Cord compression, friction, tightening, wear and local strand contact are unresolved. The through-hole tails and the turns of binding cord intentionally overlap their standing lines.

## Checks and remaining issues

Compared production front and oblique views, plus enlarged ties on both sides of representative eyes. [Attachment tests](../tests/rope-eye.test.mjs) sample the line ends and bindings through playback, check strand vertices against round stock on the early blocks and lifting fittings, and follow both types of stopper. The [outline tests](../tests/lever-shoulders.test.mjs) check signed turns through each return. The [status ledger](movement-status.md) links the separate belt, spring and later outline measurements.

The production solid screen used 49 poses for the main rope group, 25 for 014, 017–019, 247 and 492–493, 33 for 154, 278, 321, 359 and 407, and 65 for 457–458. At 97 poses the measured clearance from the new bindings to the tipping rims was at least 0.023 in 457 and 0.052 in 458. At the two bail crowns the loop vertices stayed outside the swept wire by at least 0.00040 and 0.00099 respectively.

The screens test sampled positions and omit open meshes as solid targets. The fixed bearing and hub in 261 still engage coaxially. The sweep tip and the bail ears on the pouring buckets retain their attachment overlap. Existing arrest and click uncertainties in 278 and 321 remain. In 459 the bucket attachments, crank joint and earlier worm finding remain open. In 473 the manual rope turns and hand grips overlap. The connectivity screen also locates intentionally separate objects such as 244's fixed stops, 247's seabed, 439's supply trough and 494's ground bed. No claim of complete collision clearance follows from these checks.

The loop screen found no seam above tolerance or mid-cycle pop in any of the 45 revisions. In the production build all 45 played and reset on desktop. The five requested examples also played and reset in a 390 × 800 viewport.

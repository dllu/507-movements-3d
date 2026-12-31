# Pass 123 opening views, movements 156–220 and 246–330

The Codex reviewer compared all 150 opening poses (65 + 85) against the
numbered engravings in `public/engravings`. Chrome rendered the production
async engine at time zero at 560 × 504. Thirteen sheets paired each view
with its engraving. I followed the outlines across each crossing, looked for
changes in foreground order and checked where eyes, curves and slots meet
their pivots. I consulted the ledger and linked reviews before selecting
changes. The comparison covers the opening view only except where stated
below. Earlier limitations on motion, collisions and hidden supports still
apply.

## Corrections

**168 and 169.** In both views the pitman hid the short auxiliary crank
nearly up to its pivot. Brown shows the crank lying across the face of the
pitman. Both now have a widening pitman, a raised circular seat concentric
with the central pin and a short crank with a web tangent to its end eyes.
The crank and its bearing sit in front, so the shaft ends clear of the
swinging pitman. On 168 the slotted crank also passes in front of the pitman
end. Its pin passes through the opening. On 169 the connecting link stays
behind the pitman and in front of the main crank.

The four-second analytic linkage calculation and all planar centers are
unchanged. The [168](movement-168.md) and [169](movement-169.md) joint
measurements give maximum initial errors of 1.443 and 2.883 engraving pixels
respectively. These measurements cover joint locations only. The
[721-phase comparison for 168](validation/168-oracle-comparison.json) used the
site animation's equal pitman halves. The models retain the engravings'
unequal spans. There is no 169 animation on the source site. Both rockers
continue beyond the drawn break to a pivot inferred 2.5 units from the wrist.
The bearing arrangement, depths, clearances and timing remain reconstructions.

**206.** In the [engraving](../public/engravings/mm_206.png) the pawls'
common eye obscures the end of the lever. The previous lever sat across both
eyes and its broad web hid the shape of the fulcrum. It now sits behind both
pawls and carries a forward-facing stud through their independent eyes. A
narrow web joins the bored pin end to a round raised boss concentric with
the fixed shaft. The handle has a sloping end. A narrower field of view
reduces parallax at the pivot.

The two pawl planes, pawl tips, 53 teeth and analytic cycle are unchanged.
The engraving has no accompanying animation. The fixed pivot retains its
calibrated source position (338, 49), about 12 pixels below the apparent
center of the hatched fulcrum. As a result the lever sits at a shallower
angle than in the drawing. The exact bearing depths remain inferred.

**252.** Both large roller faces formerly obscured the tops of the oblique
slots. In Brown the circles cover the horizontal guide C and the arms of D
run up across the circles. The front flanges now occupy the gap between C
and D. Each pin extends through the slot, with its rear flange behind C.
The arms have wider cheeks, concentric round ends and flared inside corners
where the sides meet the crossbar. The lower web curves into the central
input boss. The 0.13-thick front flange has gaps of 0.022 and 0.015 to the
beveled faces of C and D respectively, before the 0.68 model scale.

The [slot family checks](slot-family-review.md) still apply to the pin
openings. The source animation shifts each roller by 2.797846 units for
6 units of vertical travel. The analytic model keeps that slope and the
traverse/dwell schedule, with the existing shorter stroke of 3.6 so D stays
below the rollers. No loaded contact face or roller spin is specified. The
support, guide bush and stem continue beyond the engraving. All four
corrections use the existing scripted motion without MuJoCo.

## Verification of the four changes

I inspected the revised Chrome views against the originals and engravings,
then checked two additional times and two oblique views for each model.
The new ray tests sample the order of actual triangle hits at the crossings
over 129 poses of each crank and the ratchet, and 65 of the crossed slots.
The six focused test files passed all 31 tests.

| Movement | Poses | Cross-body pairs | Surface queries | Penetrations above 0.000001 |
| --- | ---: | ---: | ---: | ---: |
| [168](validation/168-solid-clearance.json) | 129 | 82 | 5,306,544 | 0 |
| [169](validation/169-solid-clearance.json) | 129 | 114 | 5,591,634 | 0 |

These new sweeps supersede earlier mesh and query counts. They exclude
same-body joins. The separate production screen sampled 168, 169 and 252 at 129
poses with spacing 0.02 and found zero solid or coaxial penetration and no
open target meshes. The six-pose connectivity screen flagged 6, 5 and 7
nearby pairs respectively, with no detached components, open ends, slivers
or projecting lips.

For 206 I ran the same production screen before and after the change
(baseline `ae993d7e`). The only sampled overlaps were the existing tooth
contacts, unchanged at 0.0000755 on the right and 0.0000286 on the left.
The connectivity screen found no detached components, open ends, slivers
or projecting lips. It flagged six nearby pairs, two as possible short pins
at the pawl ends. The new ray and axial extent tests verify that both hub
rings sit in front of the lever, the stud spans all three plates into the
head, and the bores stay open around the 0.085 stud and 0.15 shaft. Sampling
can miss contact between poses and does not establish loads, friction or wear.

```sh
node --test tests/{variable-crank-and-slot-layers,movement-206,movement-252,slot-family-clearance,linked-variable-crank-motion,variable-radius-crank-motion}.test.mjs
node scripts/review-variable-crank-solids.mjs
node scripts/review-linked-variable-crank-solids.mjs
node scripts/screen-production-intersections.mjs --ids=168,169,206,252 --samples=129 --spacing=0.02 --jobs=2 --out=artifacts/p123/middle/intersections.json
node scripts/screen-disconnected-parts.mjs --ids=168,169,206,252 --out=artifacts/p123/middle/disconnected.json
```

## Other differences seen in the opening views

On **312** the two thin arms meet at a point
where Brown draws a broad flat bridge, and the lower locking ends have
much simpler profiles. The [gravity escapement review](p115-gravity.md)
describes the reconstructed contacts and simplified T-heads. This existing
reconstruction is unchanged.

| Reviewed IDs | Additional observations and qualifications |
| --- | --- |
| 156–167 | 156 has a slimmer elbow and less flare inside the bend. Several rods and supports extend past drawn breaks, especially 158–160 and 166. The governor views show one position within the drawn travel. |
| 170–179 | 171 has an extended lower-left stem. 176–177 leave more room for travel. The foot on 178 is smaller than the large round end in the drawing and its operating rod runs out of frame. 179 continues a broken-off rod. |
| 180–190 | The translucent catch quadrants on 181–184 reduce contrast between layers. 186 has thinner handle loops and a tighter upper bend. A shank extends below the pivot in 188. |
| 191–203 | 197–198 show the gearing through the carriers. The lantern assembly on 199 reads as a broad wheel. 201 has a compact lower shoe and hub. The broader lobe and longer slot return of 203 are still evident, as recorded in the [slot review](slot-family-review.md). |
| 204–205 and 207–220 | The fingers of 209 are narrow, 215 has a dark broad crescent and 216 a translucent ring. 218 has a thinner S-shaped lever. The depth of 219 differs from the drawing's perspective. On 220 the round slot boss and input eye are less distinct at the fitted scale. |
| 246–251 and 253–264 | 247 continues the shank. The 248–249 cutaways expose extra depth. Gear and support extents differ on 260. 262–263 represent separate views. |
| 265–287 | 269 is compact and 270 combines two views using a see-through pulley. At full size 271's pawls appear seated behind the lever. 277 continues the spring to its inferred support. 278 opens with a broken cord for the release sequence. 279 clips the bracket. 282 changes rack and post proportions. 285 exposes the lead screw. |
| 288–302 | 292 shows a partial rim, 293 a transparent section and 295 one cylinder position. 299–300 expose more wheel depth, 301 crops the shaft and 302 completes the lower guide. |
| 303–314 | 303 has a round top eye and a thinner pendulum in place of the wider crown and rod. The recorded 307 leg taper and 308 pallet offset remain. 310's lower legs are more open. See also 312 above and the [escapement review](p115-escapements.md). |
| 315–321 | 318 has a narrow pointer and plain sector, 319 has rectangular weights where the drawing tapers them, and 321 allows more space for the weight travel. |
| 322–330 | 323 changes the support width slightly. 326–329 show more frame, cylinder or flywheel beyond the engraving crops. 330 extends the bracket at right. |

The temporary comparisons and diagnostic logs are under
`artifacts/p123/middle` and are excluded from version control.

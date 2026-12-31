# Pass 124 depth review of 156–220 and 246–330

Codex inspected all 150 movements in these two ranges. I used the status
ledger, linked reviews and [the previous engraving comparisons](p123-middle.md)
to interpret the opening pose. Fifteen sheets each showed ten movements
from the front, a quarter turn around the camera's up axis, and about 60°
the other way with 15° elevation. Chrome rendered the production async engine
at 560 × 504. The front views came from pass 123, using its revised views
where applicable. On plan views such as 246 and 322–325 a quarter turn can
mainly rotate the drawing in its own plane, so the oblique angle matters.

I looked for shafts projecting through empty space, unsupported studs,
off-center contact and large gaps between parts that could sit closer
without obstructing travel. For the five revisions I checked the engraving,
compared the three views before and after and looked back across the
assembly from two more directions at 1.4 and 2.2 seconds. Other movements
received an opening-pose visual check. Their earlier clearance limitations
remain.

## Revisions

All distances below are in each model's own units. Axial placements and
running fits are reconstructions. The five mechanisms retain their scripted
timing and planar kinematics. None uses production MuJoCo.

**158.** The connecting rod sat out in front of both disk and treadle. It now
runs between them at z = 0.12 to 0.28, leaving the lower eye behind Brown's
continuous treadle edge. The crank pin is 0.34 long, down from 0.88. The
retainers clear the rod by 0.004 and the lower retainer clears the axle end
by 0.015. The treadle axle shrank from 1.72 to 0.82. Both cheeks stand on
one base with 0.04 on either side of the beam. The [reference comparison](validation/158-oracle-comparison.json)
still applies to the motion. The engraved throw is about 0.845 disk radii,
larger than the animation's 0.6. Foot force and flywheel dynamics remain
unmodeled.

**206.** The pawls used to bear near opposite edges of the wheel. Their
independent eyes remain stacked on the common stud at z = 0.12 and 0.32.
A short fixed bend beyond each eye brings both blades and tips to the
tooth center at z = 0.215. Each bend is formed once at construction over
12 intervals from local x = 0.27 to 0.81, clear of the eye. The planar
outlines, bores, 53 teeth and stroke are unchanged. The calibrated fixed
pivot stays about 12 engraving pixels below the apparent center, as in
pass 123. There is no source animation.

**280.** The old fixed handle stud ended about 0.48 short of its post.
The long hand arm now shares the short eccentric arm's plane. The post and
brace come forward, and a stepped stud seats 0.12 inside the post. Its
0.13-radius tenon fits the narrow edge margin and the shoulder bears against
the face. The coupler moved from z = 0.90 to 0.22, with 0.03 and 0.04 gaps
to the arms. Both pins are 0.47 long, previously 1.00 and 1.90. Take-up and
friction lock remain prescribed. The rear holding pawls use the existing
baked geometric motion. Loads and drop dynamics remain unqualified. There
is no source animation.

**281.** The lever runs 0.03 in front of the disk, down from 0.36. Its pin
shortened from 0.78 to 0.48 while retaining 0.04 to the groove floor and
0.035 radial play. The shaft end clears the lever by 0.015. The frame and
brace now sit closer behind the crank sweep, with at least 0.045 handle
clearance. The fulcrum pin shortened from 1.92 to 1.50. Groove contact
still follows the analytic path. There is no source animation.

**328.** Both C shafts formerly stuck out 0.651 behind their hubs. They
now project 0.021, shortening each shaft from 1.55 to 0.92. The flywheel
center sits 0.40 behind the pinion instead of 0.99. Even its forward hub
face clears the shortened shafts by 0.0316. The input shaft shortened
from 1.38 to 0.79. Front gearing, cranks and the
[pass 109 crosshead](p109-f2-review.md) stay put. The animation supports
the 12, 30 and 30 tooth counts. To match Brown the
[model](../src/simulation/authored-cartwright-parallel-motions.js) retains
a smaller flywheel and starts one input turn into the animation, when both
cranks have moved 0.4 turn.

## Other observations

| Range | Reasons for retaining depths and possible follow-up |
| --- | --- |
| 156–165 | The disk slides in 156–157 need pins across the gap. The rod in 159 reaches the treadle and rope plane. The cord and sheave in 160 sit close together. The governor arms in 161–163 sweep around their axes. The hinged plates in 164 and cam roller in 165 use separate faces. |
| 166–185 | The eccentric cheek, grooved barrel and crank stacks in 166–169 need distinct layers. The main crank in 169 still reaches behind the link. The opposed cheeks, shoes and catches in 171–174 and 181–184 use both sides. In 175 the retaining head takes up part of the apparent rod gap, leaving about 0.125 to investigate. The twin rings in 176–177 have separate faces. The long die pin in 185 merits a travel check across the eccentrics and lifter before shortening. |
| 186–203 | The gab handles clear the catches. Some projecting shaft ends in 191, 192 and especially 194 (about 0.60 beyond the rear hub) could be reviewed as drive extensions. The worm in 195 needs opposite working faces. Rack openings in 197–199, belt paths in 201 and the slotted rocker in 203 constrain the stack. |
| 204–220 | Crossed worms and drums have real axis separation. 208 shifts axially, 210 has a separate slotted cam and guide, and 211–217 have compact stops. The front arm in 218 passes over a shaft. The long shafts of 219–220 bridge angled or separated axes. |
| 246–270 | Section views in 247–249 omit enclosing material. Pulley rims in 250, jaws in 251, guide flanges in 252 and the spring and cord in 253 occupy different planes. The pulley sections in 254–259 show transverse profiles. Screws and cones in 260–266 need length for travel. The side view of 262 is clipped, with the companion view in 263. The last four are compact. |
| 271–287 | Governor sweeps, the length of the 277 drum, rack and latch in 278, guide in 279, weights in 282 and cam toes in 283–286 constrain spacing. The spring strips in 287 need room to rotate. |
| 288–314 | Most escapements are thin already. 292 straddles the wheel. 294–295 use cylindrical timing surfaces and 297–302 have separate contact layers, including two rims across a pivot in 300–301. A shaft projects behind the pendulum in 303. The 310–312 depths remain as previously reviewed, including the simplified 312 bridge in [pass 115](p115-gravity.md). |
| 315–330 | Weights, balances and chains need separation, especially the needle over the hairspring in 318 and the weight spool in 321. The plan views in 322–325 are less conclusive. In 326–330 the rear wheels need to clear piston and beam travel. The perspective still shows long spans in 330. |

## Verification

All 67 tests passed across the `source-treadle`, `movement-206`,
`movement-280`, `friction-family-working-solids`, `movement-281`,
`cam-281-286-solids`, `movement-328` and `piston-guide-solids` test files.
New assertions inspect the rendered joint depths and support geometry over
each cycle. The [158 assembly review](validation/158-assembly.json) checked
99 pairs of 16 parts at 129 poses with 4,791,738 surface queries and no
failures. It skips fixed frame unions and checks rigidly joined moving
parts once.

For all five changes, `screen-production-intersections.mjs` sampled 129
phases at spacing 0.02. It found no open meshes. The largest distinct-body
depths were zero in 158, 281 and 328. The retained 206 tooth contacts
measured 0.0000755 right and 0.0000286 left. In 280 only the coaxial jaw
flanges and rim registered, up to 0.0000104. These are finite samples.
`check-loop-seams.mjs` found no seam above tolerance or mid-cycle pop.

The connectivity, edge mount and coincident face screens also ran. No
floating parts or open ends were reported. Two 281 near misses are the
0.012 radial fits at the shaft and fulcrum. The two 206 edge flags compare
bent blades to eye cross sections. Both bends start outside the 0.2492
hub radius. On 280 the mount check uses the full shoulder radius, and a
new test checks that the actual tenon lies inside the post. Two older
edge flags at the backstop, the handle collar and brace foot warnings
and five coplanar patches at the knee, fulcrum and jaw flanges remain.
The cylinder neck and gland in 328 retain a small coplanar patch.

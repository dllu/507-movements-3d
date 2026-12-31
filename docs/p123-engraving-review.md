# Pass 123 · Comparing all 507 opening views with the engravings

On 31 December 2026 Codex (GPT-6) compared each numbered engraving against
a paused Chrome render of the same movement at time zero. The views used the
production asynchronous engine and installed recordings, with a 560 × 504
viewport. We followed visible edges through crossings and checked which body
hides the other, whether bends and round eyes line up with pivots, and how
much of each mechanism the fitted camera shows. The comparison covers all
507 opening views. The motion and clearance checks below concern particular
parts of the revised movements. Small differences can escape the sheet review.

| Range | Findings | Models revised |
| --- | --- | --- |
| 001–155 | [Gears, drives and early mechanisms](p123-early.md) and the phase check below | 027, 039, 119, 122 |
| 156–220 | [Cranks, gears and catches](p123-middle.md) | 168, 169, 206 |
| 221–245 | Ratchets, chains and couplings below | 225, 227, 230, 232, 235, 236 |
| 246–330 | [Slots and escapements](p123-middle.md) | 252 |
| 331–507 | [Instruments, pumps and later mechanisms](p123-late.md) and the brush cylinder below | 383, 404, 448, 450, 451, 454, 492, 500 |

For the 22 changes, we rechecked opening poses, later phases and oblique
views. Contour overlays from `scripts/extract-engraving-contours.py` informed
visible outlines. Hole centres, straight edges, circular lands and their
common tangents define the new bearing profiles. Depths at hidden crossings
remain reconstructions. The local review images are excluded from Git.

## 235 · One stepped tappet

The [engraving](../public/engravings/mm_235.png) shows an oblique join just
to the left of the hinge. The owner's sketch clarifies which section should
continue behind the arm. The former hooked plate and tail were attached
only at the pin. The replacement has one broad notched nose, a round
shoulder alongside the oblique arm end, a recessed drilled eye and a thin
tail bearing on the leaf. The shoulder is part of the same closed solid.
The arm itself tapers to the fixed pivot. The pin spans the arm and rear
eye and ends just outside them.

In the hinge frame the rear face, step and nose face are at −0.49, −0.31
and 0.09. The leading section stays in the star plane. The physical contact
circles at nose and spring are retained, along with the pass 122 sliding
leaf and the prescribed return and holding-click paths. A projected sweep
of 4,001 poses gave minimum clearances of 0.03195 between shoulder and arm
and 0.00050 between blade and star. The mesh test verifies that every edge
has two triangles of opposite winding. Cross sections check the notch, the
through bore, the region behind the arm and the full-depth head. The moving
surface tests also check the spring, pin, torque direction and transfer.

The attachment screen separates the wheel from the tappet on the return
and the holding click from the wheel during release. Both gaps are temporary.
The fixed axes are independent in the engraving. The six-point star retains
its earlier working size, about 13% larger than the plate estimate. Spring
force, impacts and holding friction remain inferred. No source animation
is registered for [235](https://507movements.com/mm_235.html).

## 236 · Bent handle and two foreground pawls

In the [engraving](../public/engravings/mm_236.png) both eyes interrupt
the outline of the lever. The entire orange handle now passes behind b and
c. The nearer short pawl has a deeper eye reaching back to the handle.
Independent pins run through the lever and eyes, with 0.002 axial clearance
at the bearings. Both toes remain in their original tooth band.

The straight grip and short arm meet at the actual centre of a. A circular
outer elbow is concentric with the fixed pivot and the inside curve is tangent
to both lower edges. The source has no [registered animation](https://507movements.com/mm_236.html).
The short pawl has a steeper slope and a shorter span than drawn, to keep
its driving toe seated. Alternate drive, idle toe tracking, the prescribed
drop and flywheel coast retain their existing timing. The tests check the
seated toes, possible driving torque, spacing of the eyes and actual pins,
and the bent lever's depth and concentric outer arc.

## Other corrections

- **122.** The previous recording began at 12 s with the top wrist below
  its axis. The 23- and 29-tooth gears return to their initial wrist
  stations together after 116 s of steady travel. The motor ramp costs
  0.25 s of travel. The bake now starts at the nearest sample, 116.256 s,
  and records the next full pattern. The first and last wrists and slider
  are within one source pixel of the fitted positions. Nine time samples
  across 171 part comparisons gave 0.0068 px maximum playback error against
  live MuJoCo. The [15% reduction of the two crank radii](mujoco-122-variable-traverse.md)
  still prevents the late toggle. Neither the drive nor the joints changed.
- **225.** The [arched pawl](../public/engravings/mm_225.png) now passes
  in front of the upright's top eye. The lug, plinth, pivot and floor pin
  moved with it. Both bearings retain a 0.005 face gap. The pawl is still
  shorter than the print to clear the preceding tooth. No source animation
  is registered.
- **227.** A half-pitch opening puts a flat link level at the top, with
  opposite teeth horizontal as in [the plate](../public/engravings/mm_227.png).
  Cubic flanks leave the original circular seats tangentially and meet at
  rounded tips. Keeping the old 2.62 tip radius with this shape clipped the
  hanging plates on release. At radius 2.55 the 65-pose finite surface
  test found a minimum link-to-wheel gap of 0.00068. The pinned sidebars,
  pitch and alternating planes are unchanged. The [source animation](https://507movements.com/mm_227.html)
  runs continuously. The finite chain still oscillates two pitches either
  side of the handoff so material links never disappear.
- **230.** The [opening view](../public/engravings/mm_230.png) now shows
  disks about half as wide as tall. The rear cranks are visible beside the
  rims. This is a camera change only. The two planes remain in quadrature
  and the inferred shaft depth and rod spacings are unchanged.
- **232.** The [upper eye of A](../public/engravings/mm_232.png) is round
  about the actual pin. Tangent flanks run into the wider base, with a
  fillet at the inside corner and two unoccupied holes. A still rocks on
  the output shaft. The unsuccessful passive MuJoCo trial remains a study.
  Playback retains the analytical lift, travel, drop and draw.
- **383.** Looking down the three axes aligns the two arched end plates
  in [the end elevation](../public/engravings/mm_383.png). Relief around
  the roll faces, translucent bearing webs on both sides, the larger spoke
  openings and gaps between the eight boards make the brush cylinder
  visible. Brown's section is inferred. The [source animation](https://507movements.com/mm_383.html)
  specifies the 1.5 radius ratio and describes the speed and direction as
  conjectural. The roller and brush tips still clear the zero-thickness
  cloth by 0.002. The working-interface metadata now agrees with that gap.

## Remaining observations for 221–245

| Plates | Comparison |
| --- | --- |
| 221–224 | The working planes and sectors can be followed. 221 has a prominent backplate. 222 shows heavier wrist bosses. 223 separates the sectors in depth, and 224 completes broken-off supports. |
| 225–229 | 225 and 227 are covered above. On 226 the near bevel blocks more of frame A than in the engraving. The small two-hole detail on D is indistinct. On 228 and 229 the hanging chains extend beyond the illustrated lengths. |
| 230–232 | 230 and 232 are covered above. 231 retains a shorter coupler to pass both dead centres. The base extends beyond the two ground pivots. |
| 233–237 | 233 completes the wheel where only a section is drawn. 234 and 237 retain inferred flag spacing and the lower spindle. 235 and 236 retain the proportions noted above. |
| 238–241 | 238 shows the tip positions at one stage of the swing. 239 completes a wheel cropped in the drawing. 240 retains the curled strip and stop. The lever ends on 241 are heavier than drawn. |
| 242–245 | The band and brake crossings on 242 and 243 agree in order. 244 shows the full pan in the balance pose. 245 uses a longer exposed stem to show the travel in the bayonet slot. |

The strongest remaining differences elsewhere include the foreground dish
on 147, the narrow top joint on 312, and the subdued linkage on 471. The
wide camera on 504 allows the full orbit. These are recorded for separate
review. A single opening view cannot establish contact over a stroke.

## Verification

The analytical loop check covered 20 models. It found no seam or mid-cycle
pop above tolerance. For 119 and 122 the baked-loop tests separately compare
the installed geometry, physics fingerprints, restarts and loop continuity.
A 65-pose body screen on 225, 232, 235, 236 and 383 found no solid penetration
above 4 × 10⁻⁸ model units. It excludes the open cloth surface and does not
prove clearance at unsampled times. Four-pose coincident-face checks found
no flagged faces on the six revised movements in 221–245 or on 383.
See the linked family reviews for the other checks and residuals.

```sh
node scripts/bake-mujoco-movement.mjs 119 122
node --test --test-name-pattern='^119 |^122 ' tests/mujoco-baked-loops.test.mjs
node --test tests/{carrier-pawl-225-contact,movement-{225,227,230,232,235,236,383},coupling-clearance,chain-drive-working-parts,lift-draw-pawl-232-solids,alternating-pawl-236-contact,star-tappet-working-parts,springs-catches,see-through-part}.test.mjs
node scripts/screen-body-intersections.mjs --ids=225,232,235,236,383 --samples=65 --out=artifacts/p123/new/bodies.json
node scripts/screen-coincident-faces.mjs --ids=225,227,230,232,235,236,383 --out=artifacts/p123/new/faces.json
node scripts/screen-disconnected-parts.mjs --ids=225,227,230,232,235,236,383 --phases=3 --out=artifacts/p123/new/joins.json
node scripts/check-loop-seams.mjs --ids=27,39,119,122,168,169,206,225,227,230,232,235,236,252,383,404,448,450,451,454,492,500 --all
```

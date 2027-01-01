# Pass 128. Flat belts between different tangent planes

Codex changed **011 and 243**. I checked the status ledger, previous
[011 alignment](p92-r-review.md) and [243 ribbon](p93-g-review.md) reviews,
the [011 engraving](../public/engravings/mm_011.png) and the
[243 engraving](../public/engravings/mm_243.png). The
[source animation index](../src/data/source-animations.json) lists both
animations as unavailable. I compared Chrome renders from the production
async engine before and after at the opening pose, from both sides and
above, and checked enlarged views of the joins and later pulley positions.

## From one tangent to the other

In 243 each span used to stay flat for the quarter of its length nearest
the guide. In 011 easing and then normalizing the interpolated width vector
concentrated the turn around the middle. The new
[shared calculation](../src/simulation/authored-belts.js) projects both
pulley axes perpendicular to the straight run. Those directions lie in the
two tangent planes. The band rotates between them about its own line of
travel. Its angular rate increases from zero over one belt width, stays
constant, then decreases to zero over the final belt width. The edges
start turning immediately and meet the rims tangentially. Both mechanisms
retain their original centerlines, lengths, speed ratios and wrap paths.

| Run in direction of belt travel | Turn at midspan before | Turn at midspan now | Total turn |
| --- | ---: | ---: | ---: |
| 243 left spool to guide | 66.7° | 45° | 90° |
| 243 right guide to spool | 23.3° | 45° | 90° |
| 011 diagonal | 49.7° | 47.2° | 94.5° |
| 011 vertical in elevation | 45.4° | 45° | 90° |

For 243 the sharp edges remain separate from the broad faces. Both copies
of the mesh seam and every contact transition use the same tangent plane
for shading. The greatest change in angle over 1% of a span fell from about
1.8° to 1.03°. The edge lengths on the two twists now exceed their
centerlines by about 0.47% and 0.60%, down from 0.69% and 0.88%.

For 011 the skewed belt approaches the lower pulley at about 9.72° on both
sides. The drum sees 0° and 24.46°. This accounts for the projected angle
above 90° on one run. The largest twist rate measured along either run fell
from 1.97 to 1.04 times the mean rate. Each belt section now uses the
analytic tangent of its own line or wrap at the join. The finite triangles
on the skewed wraps previously cut into the cylindrical tread envelopes
by up to 0.00160 on the drum and 0.00081 on the pulley. Radial allowances
of 0.0017 and 0.0009 on the visible treads account for these chords.

## Related drives

I searched the band geometry builders and their callers for changing
width directions and compared the other likely candidates to the plates.

* **009 and 010.** Each belt edge follows its own cone radius. At 33 phases
  I measured changes in width direction over 5,780 and 5,772 free-span
  sections respectively. The largest turns were 28.3° and 46.9°. The
  fraction turned followed the fraction of the span traveled within 0.48
  and 1.35 percentage points. Both already distribute their turn.
* **062 and 390.** The crossed configurations have parallel shaft axes.
  The auxiliary drive of 062 bows axially to clear the crossing. In 390
  the two spans occupy separate depths. Neither needs a quarter turn.
  The other selector and governor bands keep parallel working axes.
* **003 and 004** use round laid rope in the current models. Their
  right-angle routing has no flat face to twist. No rope geometry changed.

## Verification and limits

All 45 tests in `movement-243`, `pulley-belt-geometry`,
`band-drive-working-parts` and `belts-1-23-clearance` passed, as did the
011 linkage test in `models.test.mjs`. New checks cover the rendered
cross sections, closed outward surfaces, 243 seam normals, tangent
transitions and the clearance of every 011 belt triangle against both
rotating tread envelopes. The minimum radial clearances are 0.000104
and 0.000093 in 011. The existing 33-pose test of 243 made 5,250,960
belt-to-pulley surface queries with minimum gap 0.000074.

The production intersection screen at 129 phases and 0.02 spacing found
zero solid or coaxial depth and no open meshes for either movement. The
loop, coincident face and connectivity screens found no discontinuity,
coplanar patch or detached part. Three proximity flags in 243 concern
pulley webs and shafts across the hub or bore clearance.

These are scripted steady drives with no production MuJoCo. The twist
profile, skew on the 011 wraps and small running clearances are geometric
approximations. The model does not solve elastic strain, loaded tracking,
friction or transmitted torque. The sampled surface checks cover the
rendered motion only.

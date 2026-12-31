# Pass 124 · Depth and ratchet travel

I turned each of the 507 production models a quarter turn about the camera's up axis, then viewed it from about 60° on the other side and 15° above. That gives 1,014 views to compare with the front views and engravings. Some authored cameras already look along the axis of motion, so a quarter turn alone can be misleading. I checked the revised assemblies again in Chrome, including the source view.

**18 movements changed in depth.** The three other visible models affected by the shared wheel correction are 073, 225 and 240. The counts below concern the production site. The reference-only 082 wheel also uses the corrected builder.

| Review | Depth changes |
| --- | --- |
| [001–155](p124-early.md) | 140, 142, 144 |
| [156–220 and 246–330](p124-middle.md) | 158, 206, 280, 281, 328 |
| 221–245, below | 232, 235, 236, 241 |
| [331–507](p124-late.md) | 348, 405, 406, 419, 487, 505 |

The review looks for excess space between crossing parts, a pin reaching well beyond the last journal, a joint ending short of its support, or a working edge displaced from the middle of its mating surface. The engraving rarely determines the depth, so dimensions below are inferred in each model's units. The remaining assemblies had visual review at their opening poses. There is no catalog-wide swept-clearance claim. For example the drive extensions on 191, 192 and 194 and the rear shaft on 303 merit more study. A projecting shaft is explicit on 488.

## Ratchets and intermittent motion

**[232](../public/engravings/mm_232.png)**. Pawl C and the wheel fill the same 0.20 band. Carrier A, handle B and the coupler cross each other in projection. They stay in separate layers with 0.015 between plates and 0.002 between each C boss and its bearing surface. The shaft now spans the wheel, A and B with a 0.02 projection at each end. Visible depth fell from 1.557 to 0.685. The prescribed rocking branch and friction dwell remain. The earlier passive MuJoCo trial jammed.

**[235](../public/engravings/mm_235.png)**. The blue star, orange arm and holding click now occupy z = 0.215 to 0.385. The front of the gold beak ends flush with them. Its projection above the rear plate is 0.176, the common 0.17 thickness plus 0.006 running clearance. The eye and tail pass behind the arm and the spring follows their midplane. The [stepped tappet](p123-engraving-review.md) is still one closed piece. The single clamp reaches the arm. The visible assembly is 0.456 deep including pins. The star is still about 13% larger than the plate estimate. The spring and release follow prescribed geometry. The maximum sampled gap at the working noses was 0.00059.

**[236](https://507movements.com/mm_236.html)**. Brown describes nearly continuous rotation. The engraving has fifteen teeth and no registered animation or specified advance per oscillation. The requested interpretation gives **one tooth per full back-and-forth**. Each pawl crosses one crest on its return and drives on the adjacent tooth on its next stroke. Fifteen cycles turn the wheel once. The 17.5° swing starts at the engraved lever angle. At the intermediate reversal the wheel has advanced 0.49983 pitch from the preceding bottom reversal. Its two half-strokes together give exactly 24°.

- Both straight bars are 0.13 thick, centered in the same 0.18 tooth band. The two eyes run 0.002 in front of the bent lever. There is no spacer behind c. Hardware included, the assembly is 0.448 deep.
- The two nominal end stations are half a pitch apart in travel. The selected roots are separated by two tooth positions. The loaded strokes end 0.025 pitch before each station. The wheel coasts through the reversals, slowing by at most 15%. Both pawls drive under load for about 39% of their respective half-strokes. The return follows the finite tooth profile. Where it lifts the interpolated pawl, the reported speed follows that corrected position.
- The tooth root radius is 1.42 on a 1.62 outside radius. I retained the reconstructed axle 17 pixels below the engraved center at (285, 318) in the 525-pixel scan. This lets c clear a passing crest as a straight bar. At the opening, its toe rests near a crest instead of down in the engraved notch.
- The shaped lever reversals were fitted offline for one turning point, a small peak hand speed and at least 0.20 pitch of loaded drive per pawl. The measured peak to median lever speed ratio is 1.65. Motion, inward acceleration during the drop, coast and recovery are prescribed. Contact normals and finite seating were checked. Flywheel inertia, load and hinge forces are not dynamically solved. This replaces the earlier two-pitch travel and reversal settings.

**[241](../public/engravings/mm_241.png)**. The driving tooth and retaining click used only 0.10 of their 0.18 thickness against A. They now straddle its center, with the full width in contact range. The disk backs the tooth directly. The two pins and click pivot have short projecting ends. The working flanks and prescribed impact law remain unchanged.

**Shared wheel openings.** The circular path for the wheel bore had only two distinct points in the extruded mesh. I used 96 or 128 perimeter segments and fit the separate bosses and liners to their seats. The shared builder serves 073, 206, 225, 235, 236, 240 and 241, plus the synchronous 082 reference. The production 082 MuJoCo treadle uses its own wheel. Tests probe each opening at both faces and mid-depth and check the wall at 32 angles.

**Other side views in 221–245.** On 221–224 the gear faces and connecting shafts account for the spans. The carrier eye on 225 needs to pass its upright, and 226 is a bevel gear. The chains in 227–229 alternate link planes. The crank arms in 230 and the ratchet in 231 use separate working layers. The pins on 233 and the face teeth on 234 and 237 work across their supports. I retained 238's anchor, the paired stops on 239, the three stops and bending strip of 240 and the belt, slot and guide separations on 242–245.

## Verification

In 129 production samples on each of 073, 206, 225, 232, 235, 236, 240 and 241, the largest solid depths were 0.0000755 at 206's existing tooth contact, 7.34 × 10⁻⁹ at 236 and 6.82 × 10⁻⁸ at 241. The others reported zero. There were no coincident-face flags. A connectivity screen sees separate assemblies when the frameless pawls or the driving tooth disengage in 235 and 241. Pin passages and working contacts were checked separately. See the linked family reviews for other sampled contacts including the tied cords on 406 and the band seats on 419. All 21 changed production models passed the loop seam and mid-cycle jump screen.

```sh
node --test tests/{movement-073,movement-206,movement-225,carrier-pawl-225-contact,movement-232,lift-draw-pawl-232-solids,movement-235,star-tappet-working-parts,movement-236,alternating-pawl-236-contact,movement-240,ratchet-stop-240-working-parts,movement-241,single-tooth-241-contact,springs-catches,ratchet-wheel-bores}.test.mjs
node scripts/screen-production-intersections.mjs --ids=73,206,225,232,235,236,240,241 --samples=129 --jobs=3 --out=artifacts/p124/our/finalrat.json
node scripts/screen-coincident-faces.mjs --ids=73,206,225,232,235,236,240,241 --jobs=2 --out=artifacts/p124/our/ffaces.json
node scripts/screen-disconnected-parts.mjs --ids=73,206,225,232,235,236,240,241 --phases=3 --out=artifacts/p124/our/fdisco.json
node scripts/check-loop-seams.mjs --ids=73,140,142,144,158,206,225,232,235,236,240,241,280,281,328,348,405,406,419,487,505 --all
```

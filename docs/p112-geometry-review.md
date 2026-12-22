# Pass 112 • Extruded plates, turned sections and outlines

On 2026-12-21 Codex compared all 22 revised movements with Brown's engravings in the production viewer, including the opening pose, oblique views during travel and the backs. The checks used software WebGL. The local contour extractor helped locate edges, breaks and covered parts. A broken line at the crop, a hatch, a shadow and a working surface call for different interpretations.

## Catalogue screens

- [Faceting](../scripts/screen-faceting.mjs) checks triangle geometry and shading at the opening pose. Of 507 models, 14 raised its specific low-poly flag. I inspected those 14, several other high scores and the source beside them. The sack on 012, bell on 357 and frame on 472 needed new curves. I retained 288, 295, 296, 338, 366, 375, 441, 443, 450, 468 and 491 after checking the flagged features at the review scale. Working edges, small details and fluid surfaces can also trip this threshold. All 22 revised models finished with zero flagged machine meshes at the default settings. The separate figure score is outside this claim.
- [Plate overhangs](../scripts/screen-plate-overhangs.mjs) uses the production loader. The final run counted 13,931 visible non-instanced meshes and 2,740 candidate plates. It reported 1,628 candidate pairs in 131 movements, including repeated teeth. Each pair needs inspection before classifying it as a defect. Three poses filter out changes in the relative transform. Each local face is projected into a 64 by 64 window around a smaller attachment. The screen counts pixels both over metal and past its edges, including the edges of holes. The signs denote the local extrusion axis, independent of the camera.
- The overhang test found the old projecting piece on 308, about 69% outside the pallet. The new hits there are the two screw heads. I also checked examples against the drawings. The tappets on 065, 071 and 241, the angled pallets B and C on 297 and the pendulum strips on 306 have separate jobs. On 445 and 446 the stem projects through the **water**. These parts stay.
- A source review was essential for 223. Its rear wedges lay in the planes of the rear sectors themselves, so a face-attachment test alone missed them. Other blind spots include bevelled hosts, boxes, merged meshes, variable-depth castings, widely separated planes, small projections and geometry invisible at the first pose. The filter requires 5–95% of an attachment outside the projected plate. Neither screen establishes catalogue-wide freedom from patch geometry or interpenetration. Visual follow-up was selective outside the 22 revisions.

## Parts and motion

| Movements | Reconstruction | Checks and remaining differences |
| --- | --- | --- |
| [012–022](p112-pulleys.md) | 28 closed, bored stirrups with constant-thickness bends, a fitted case on 014 and a rounded sack on 012 | Rope vertices checked against the changed hardware at 30 or 32 poses. Loads, elasticity and free swing remain idealized. See the family report for intentional seats and the 014–015 caption discrepancies. |
| [074](../public/engravings/mm_074.png) | A gently crowned web runs into the flat land on the back of each bevel wheel. The rim, tooth seating cone and relieved teeth retain their working dimensions. | Closed, outward triangle skins and sampled entry and release against both output shafts and gears. Tooth counts, dwell and unloaded drive remain reconstructed. |
| [090](https://507movements.com/mm_090.html) and [091](https://507movements.com/mm_091.html) | Each casting has a single bored perimeter with tangent stem fillets. Elliptical ends on 090 meet straight working faces. Circular cheeks on 091 frame the constant-width cam and two bearing strips. | Both site animations agree on the direction of slide. The site extends the rods off screen. Here the stems end at the engraved breaks. Guides and bearings are ideal constraints. Only short shafts are shown. |
| [128](../public/engravings/mm_128.png) | Mirrored circular arcs meet the rails, corners and stem roots tangentially. The two different working projections stay integral to the bore. | Native collision cells and playback were regenerated from this outline. Guide friction, depths and broken stem lengths remain inferred. |
| [223](p112-sectors.md) | Removed eight rear wedges. Eight bored plates each carry a continuous perimeter out to the teeth. | Zero paired overlap at 538 poses. There can be shadows and visible hairlines between planes. Speed changes remain prescribed. |
| [303](p112-anchor.md) | One Graham anchor with concentric locks, flat impulse faces, rounded elbows and a real arbor through both eyes. | A 257-pose body screen found no penetration. The top eye simplifies the broad crown and the running gap is visible at high zoom. |
| [308](../public/engravings/mm_308.png) | A single 78 by 20 pixel pallet with screw holes extends to the wheel plane. Its whole perimeter participates in the impulse calculation. The bearing end of the cock and the swept sides of the pendulum have smooth walls. | At the engraved pose the measured pallet is shifted 29.59 pixels right and 8.5 up so Q can release the wheel onto the right edge. At 1,601 poses the minimum native pallet gap was 0.001682. The 129-pose body screen at 0.01 spacing reported zero penetration. The lock still creeps about 6° on lift. |
| [357](../public/engravings/mm_357.png) | Turned cubic sections replace angular bell, bowl and foot profiles. The spring retains 12 turns with finer axial and radial sampling. | Both half-castings have paired boundary edges including their cut faces. The selected joint and gear checks passed. A 33-pose screen at spacing 0.02 found no solid penetration. The coil and curved arm have open ends. Spring seats measured 0.0430 and 0.0263. The casing looks slightly tall. Tilt is prescribed. |
| [472](../public/engravings/mm_472.png) | Smooth casting contours replace long angular chords on the column, arch and feet. | Subtracting the casting profile from the internal reservoir projection leaves only the pump and valve openings. The passage is inferred and the pressure cycle prescribed. |
| [482](../public/engravings/mm_482.png) | The domed lid, crown and rod bore share one turned section. Each quadrant of the notched valve skirt is swept continuously without internal column walls. | Bore radius 0.079 for the 0.075 rod. The selected moving passage checks passed. The separate detail of valve D is omitted. The schematic mercury volumes still include immersed walls. |
| [494](https://507movements.com/mm_494.html) | Concentric arcs terminate directly in the two points. One rounded stone has two local sockets at the correct depths. The front view shows both jaws. | The site animation supplies the close, lift, land and release sequence. Its polygonal block differs from the softer engraving. Each point comes within 0.000029 of its seat. The 65-pose two-way surface check and the body screen found no unintended solid penetration. A bed supports the released stone. Grip and loading remain prescribed. |

The site's [animation index](../src/data/source-animations.json) lists no canvas reference for 014, 074, 128, 303, 308, 357, 472 or 482. The other references are discussed above or in the family reports.

## MuJoCo checks

Only 090, 091 and 128 in this pass use production MuJoCo recordings. The ten-turn native tests on 090 and 091 measured maximum contact penetrations of 0.00339 and 0.02479 source pixels. On 090 the full swept-circle clearance was 0.10 pixel. On 091 the maximum sampled solid penetration at the liners was 0.00586 pixel. The four-second bakes reproduced the live poses within 0.0053 and 0.0047 pixel respectively. Both retain live validation.

On 128 the 18-second native run at 0.25 ms used 607 cells. There were no resets or outside-wall contacts. Maximum soft penetration was 0.066 pixel. Playback differed by at most 0.00896 pixel from the fine solve and 0.07174 pixel from the 0.5 ms solve. The 6-second repeating segment follows startup. The old offline registry's witness marks are separate from the baked model.

## Repeat the checks

Use one worker for the broad screens. Keep the reports outside Git.

```sh
node --expose-gc --max-old-space-size=1152 scripts/screen-plate-overhangs.mjs > /tmp/plate-overhangs.jsonl
node scripts/screen-faceting.mjs --jobs=1 --max-old-space-size=1200 --out=/tmp/faceting.json
node --test --test-concurrency=1 tests/screen-plate-overhangs.test.mjs tests/yoke-outlines.test.mjs
node --test --test-concurrency=1 tests/mujoco-eccentric-yoke.test.mjs tests/mujoco-triangular-eccentric.test.mjs tests/three-wiper-bake.test.mjs
node --test --test-concurrency=1 tests/mutilated-bevel.test.mjs tests/movement-{308,357,472,482,494}.test.mjs tests/lifting-contact-solids.test.mjs
node --test --test-concurrency=1 tests/governor-274-357-solids.test.mjs tests/hammer-working-interfaces.test.mjs tests/gas-meter-working-solids.test.mjs
```

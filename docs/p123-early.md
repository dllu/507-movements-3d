# Pass 123 · Opening views 001–155

I compared each production opening view with its numbered engraving in 13 side-by-side sheets. The captures use the asynchronous engine in Chrome, paused at time zero in a 560 × 504 viewport. I looked at which parts cover one another, outlines, where bends meet pivots and possible false overlaps. The screen covers one view per movement. It leaves motion and solid clearance unverified except where specified below. I also checked the ledger and previous reviews, especially passes 54, 109 and 111.

## Changes

- **027**. Both shafts were foreshortened and the rear end disappeared behind the wheel. I lengthened the projecting ends, increased the radius from 0.075 to 0.10 and adjusted the upper-left view. From the carrier boss to the tip, the new projection runs right by 0.35 wheel diameters and down by 0.14, close to the engraving's 0.34 and 0.16. The seating planes and roller paths stay fixed. Shaft lengths in depth are inferred and look long from the side. The central knob remains omitted because the rollers cross its position. There is no source animation. The recalculated display profile keeps the previous 4.65 s cycle.
- **039**. Both [the engraving and animation](https://507movements.com/mm_039.html) crop the connecting rod. Fitting its upper wrist made the visible mechanism tiny. The camera now fits the full working orbit. The ring occupies 52% of the view height, previously 29%, at a 1.1 aspect ratio. Zooming out still shows the complete rod. The equal gears needed for two sun rotations per orbit remain, despite the slight difference in apparent size in the drawing.
- **119**. The opaque guide hid most of the pinion. [Brown's plate and the source animation](https://507movements.com/mm_119.html) show overlapping outlines. The guide now uses the existing translucent material, keeping a visible slot, a solid bar ahead of the pinion, a projecting shaft and the optional outline view. The live and baked models use the same geometry. The rebuilt 8 s MuJoCo asset differs only in its reconstruction note after decompression. Round-trip error was 0.0041 px across 90 part samples. Retention of the mesh is idealized and rear attachments are inferred.

I rechecked all three against the old opening and engraving, in motion samples and at two oblique angles. Local comparison sheets are in `artifacts/p123/early`, including `final.jpg`. Only 119 of these three uses baked MuJoCo. The other two retain scripted motions.

## Grouped visual observations

| Plates | Observations and remaining differences |
| --- | --- |
| 001–012 | Crossed bands, wraps and the movable tensioner read in the expected order. Spokes flare and shaft ends are heavier than the lines in the plates. |
| 013–024 | Hooks and reeving appear aligned. 014 has heavy cheek plates, 015 exposes nested sheaves by transparency and several hauling ends leave the frame. |
| 025–036 | 027 changed above. 030 retains rounded corners, 035 aligns its slotted arm with the spring and 036 has reconstructed tooth spacing. |
| 037–048 | 039 changed above. 038 has soft sector junctions. 043 shows the shaft crossing. 045 omits the separate detail view, 047 is sectioned and 048 crops the handle. |
| 049–060 | Forks and crossed bands read clearly. 054 retains an enlarged upper element. 058–060 show continuous bands where the drawings use breaks. |
| 061–072 | Transparency exposes wheels in 061–062, 067 and 070–071. The striker in 063 and hammer in 072 appear aligned. 066 completes the worm wheel. |
| 073–084 | Ratchets and visible springs generally meet their pivots. 076 extends past the crop. 081 retains a raised spindle and 084 has a broader fork. |
| 085–096 | Wheel and yoke positions broadly agree. 085 omits the bed, 089 includes the full rod, 092 has flared spokes and 095 has a heavy wall. |
| 097–108 | 098 uses a transparent rocker cover. The 101 wrist is hard to see in its slot at small scale. 105 includes the full lower frame and 106–107 have broad supports. |
| 109–120 | 119 changed above. In 117 the yoke partly obscures the working parts. In 120 the teeth of the jaw and wheel remain hard to distinguish. |
| 121–132 | The upper wrist in 122 originally started on the opposite side. The [new recording](p123-engraving-review.md) restores the opening phase. 123 looks small because the view fits the stroke. 127 crops the pump barrels, 132 has an inferred bed. |
| 133–144 | The cage, yoke, toggle, saw and scissor crossings in 134, 137, 140, 141 and 144 appear coherent. The span and depth of 137's rollers remain approximate. |
| 145–155 | The dish wall in 147 hides more ramp than the sectional drawing. 150 retains extra shaft length for shifting, 153 a shortened elbow. The last two catches appear aligned. |

## Validation

A 257-phase rendered-body screen on 027 covered 19 meshes in five bodies. Maximum sampled penetration was 5.35 × 10⁻⁹ model units at the roller and groove wall. This is sampled evidence only. The fixed-camera, contact, playback and focused projection tests passed.

```sh
node scripts/measure-display-profiles.mjs 27
node scripts/bake-mujoco-movement.mjs 119
node scripts/screen-body-intersections.mjs --ids=27 --samples=257 --out=artifacts/p123/early/27.json
node --test tests/{opening-camera-motion,gears-24-46-source-match,opening-gear-contact,sun-planet-contact,mujoco-endless-rack}.test.mjs
node --test tests/{opening-gear-and-guide,display-tooth-passing,see-through-part}.test.mjs
node --test --test-name-pattern='^119 |^movement (27|39) ' tests/{mujoco-baked-loops,models}.test.mjs
```

Three other reports fingerprint the entire gear module. I regenerated them with their usual validation scripts. The bevel and worm files changed only in the module hash. The irregular gear report also has a shift of less than 3 × 10⁻¹⁵ in the extrema of the 196 gap. All three irregular pairs still have zero projected overlap in 513 samples apiece. The additional 19 report and family tests passed, bringing the total to 60.

```sh
node scripts/review-irregular-gear-contact.mjs
uv run --python /usr/bin/python3 --no-project --with shapely python scripts/review-irregular-gear-contact.py
node scripts/review-200-226-bevel-solids.mjs
POSES=33 node scripts/review-special-worm-solids.mjs
node --test tests/{irregular-gear-family,bevel-200-226-solids,special-worm-solids}.test.mjs
```

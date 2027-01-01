# Pass 130 · Ten follow-ups from the catalog review

Codex (GPT-6) revisited the [ten findings](p129-review.md). I compared the engravings, opening views, enlarged working faces, oblique views and poses during travel. The four sections below come from the actual meshes, sliced at the same locations as in pass 129. Red marks overlapping material. The figures use a separate scale for each movement.

![The moving hook eye now clears the rope, and the fixed pivot now runs in a bore.](p130-sections.svg)

- [252, 253 and 267](p130-catches.md) cover the roller pins, filleted hooks and sliding shoes.
- [323, 352 and 360](p130-bearings.md) cover the ruler frames, windlass and rocking beam.
- [405 and 419](p130-cords.md) describe the fixed-length drawing thread, matched band payout, finite trace error and inferred compliance.
- The winding stop and balance pumps are detailed below.

All ten use scripted or geometric playback. None uses production MuJoCo. The contact checks concern the visible parts and sampled poses in the linked reviews. They leave forces, bearing loads, friction and impact outside the scope of this pass.

## [214 · Winding stop](../public/engravings/mm_214.png)

Kept the 10 and 12 teeth, phase, pitch radii, stop fingers and keyed arbors. The [original animation](https://507movements.com/mm_214.html) resets at its terminal hold. The 3D version still demonstrates reverse travel to the other stop. The tooth depth follows the short teeth of the engraving. The former straight sides left a changing gap.

The pair now uses the shared external involute from 239. The 20° pressure angle and module 0.48 give a base pitch of π × 0.48 × cos(20°). With the old 0.30 addendum the sum of the approach and recess lengths covers just 0.952 base pitches. A 0.34 addendum gives **1.055** and keeps the contact above both base circles. The 0.40 dedendum retains 0.06 radial tip clearance. A 0.04 tangent round joins each radial foot to the root arc. The simple analytic outline replaces the earlier offline square profile and generator. One smooth extrusion contains the keyed bore and teeth.

The same 361 poses at 1–2.6 s as in pass 129 gave a maximum nearest outline gap of **0.000062**, down from 0.02979. Across 97 poses between the two blocking limits, sampled mesh clearances were 0.00000059–0.000061. Offsetting the counterwheel by 0.0001 rad in either direction at 33 points over a tooth pitch consistently drove a face into its mate. Both stop contacts still block overtravel. The 65-pose production screen at 0.024 spacing reported only finger contact at rounding scale. The pressure angle and finger geometry are inferred. The ratio and reversal are prescribed with no compliance, backlash take-up or collision response.

## [465 · Balance pumps](../public/engravings/mm_465.png)

Brown shows two braced supports on the banks and a man leaning right over the descending arm. No source animation is available. The corrected frame has braced posts at the front and back, each seated on the bank and supporting a rail. Two cross ties run below the beam in the space between the posts. They leave the middle free for the pitmans. The banks now extend under the feet, and the water meets their inner walls. A bored stand on the back rail carries the pivot. I checked the seat, both banks, the well, the lowered ties and opposite tilts, including a near-profile view.

The opening retains the engraved beam angle and starts on the right downstroke. Each level crossing now has the operator leaning toward the descending foot. The torso rolls about the hips. The knees and elbows solve two-link chains to fixed footholds and grips. The hand bar stands forward enough for the sleeves to clear the torso. The opening direction, post depths, operator phase and 6.2 s sinusoidal drive are assumptions. Water returns through an inferred outlet. Flow and valve timing remain prescribed.

Ray checks confirm that all four posts bear on the masonry and meet the rails. The rigid limbs, grips and ankles close at 129 poses. The production screen at 65 poses and 0.024 spacing found no beam, tie, support or pump linkage interference. The figure uses overlapping joint caps and hands around the bar. The schematic water column overlaps the delivery disks by up to 0.02233. The attachment check flags the four free check disks during lift, with no permanently floating parts. Neither 214 nor 465 had coincident-face or seam flags.

## Repeatable checks

```sh
node --test tests/{movement-214,gear-finger-stop-working-parts,movement-239,opposed-spur-239-contact,movement-465,fountain-balance-interfaces,p117-water-seals,p119-pump-water}.test.mjs
node scripts/screen-production-intersections.mjs --ids=214,465 --samples=65 --spacing=.024
node scripts/screen-coincident-faces.mjs --ids=214,465
node scripts/screen-disconnected-parts.mjs --ids=214,465
node scripts/check-loop-seams.mjs --ids=214,252,253,267,323,352,360,405,419,465
```

The ten display profiles were remeasured. All ten loop checks completed without a seam or mid-cycle jump above tolerance.

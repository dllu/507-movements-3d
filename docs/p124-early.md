# Pass 124 · Depth review of 001–155

I reviewed all 310 side and oblique captures, paired with fronts on 16 contact sheets. The Chrome captures use production models at time zero, yawed 90° and about −60° with 15° elevation from their authored cameras. Oblique starting cameras mean the 90° view sometimes still shows part of a face. I used the ledger, earlier assembly checks and engravings to distinguish working clearances from inferred space. This screen cannot establish clearance throughout every movement.

## Corrections

Dimensions below use each model's world units. All three retain their analytical motions, original pivot locations and frontal outlines. Axial dimensions are inferred. Only 142 uses prebuilt geometry. None of these three uses MuJoCo.

- **[140 · Toggle punch](movement-140.md)**. The connecting link stood 0.22 ahead of the lower toggle. The hand lever now shares the lower toggle's plane. The upper toggle, lower toggle, hand lever and connector are each 0.06 thick. A 0.02 gap between the middle and front layers lets the connector pass the lever shaft. The ram eye is centered over the tool. The shelf finishes flush with the pedestal, 0.01 behind the handle. A first trial brought the lever into the outer corner of the shelf at bottom dead center. The final assembly clears it. The [source animation](https://507movements.com/mm_140.html) shows a shorter handle swing than the engraving-based 123.53° closing stroke, as before.
- **[142 · Silk traverse](movement-142.md)**. The 0.06-thick rod stood 0.22 ahead of the crank. The rod, crank and disk now share a thickness of 0.08. The rod clears the taller of the nut and bolt head by 0.01, giving a crank-to-rod gap of 0.065. The carrier clears the gears by 0.01. The rear stud projects 0.02 beyond its bearing. The planet axle still projects 0.01 behind the disk. The central stud cap needs its own plane because it projects over the gear teeth. The rod guide remains idealized and invisible. There is no registered source animation.
- **[144 · Lazy tongs](movement-144.md)**. The 0.28 gap between two sets of 0.20-thick bars left more air than metal across each pin. Both sets now run 0.01 apart. The moving pins span 0.46 instead of 0.88. Both clevises and the fixed shaft were shortened to fit. The front cheeks still clear adjacent retaining heads when folded. Brown's dotted outlines place the translucent post in front of the links. It clears the foremost moving cap by 0.05. The [source animation](https://507movements.com/mm_144.html) shows the same reversals and stationary third crossing. Playback retains its smooth eight-second cycle and 3:1 travel.

## Other observations

| Range | What the side views show |
| --- | --- |
| 001–020 | Paired band wheels line up. Skew guides on 003–004, separated crossings, multiple-groove drums and layered sheaves need space. The housing on 014 still looks bulky. |
| 021–040 | Ordinary gear pairs generally share a working plane. The very long shafts on 027 reproduce the projecting ends from pass 123. Shortening them would change the opening. The slot bearings, spring and guide pins on 035–036 and the rod on 039 use separate layers. |
| 041–060 | Helical, stacked and grooved faces correspond across pairs. Clutch travel, forks, concentric working shafts and belt shifting explain the wider assemblies. 054 still has the large collar block. |
| 061–080 | The worm drive, cut sleeves and drums contain real axial stacks. 077 hooks run in front of pegs. The pawls on 078 already share a plane and their relieved toes reach back into the wheel. The 079 crown teeth are on the wheel face. The hooks on 080 cross. |
| 081–100 | Projected treadle links, separate crown sectors, catch pins and cam followers account for most apparent spacing. 095 has a heavy support. The studs on 098–100 could merit closer study. |
| 101–120 | Screw and barrel depths serve the sliding or threaded members. The wide supports on 106–107 remain inferred. The racks generally run in the pinion's plane except where two distinct meshes are required. The 119 shaft passes through the slotted front guide. |
| 121–139 | 122 and 125 stack rods, pin eyes and floating links. Some headroom around their pins may be reducible. The guide and sector supports on 133 account for an appreciable span. The 137 yoke surrounds the cam. No new clearance claim on these. |
| 140–155 | Besides the three changes, 145 has a separate slider standard, tie rod and beam. 149 retains two staggered cam and roller sets. The shaft projection in 150 accommodates stack travel. The stepped 153 arm and 154 drive pins still stand well forward. |

## Checks

I reviewed the revised front, edge and oblique views alongside their predecessors and two further poses per movement. Local sheets are in `artifacts/p124/early` including `comparison.jpg` and `motion.jpg`.

- The [140](validation/140-clearance.json) and [142](validation/142-clearance.json) profiles had zero overlapping pairs at 721 samples each. [144](validation/144-assembly.json) had zero failing pairs across 48 visible meshes at 65 configurations including both stroke limits. The [145](validation/145-assembly.json) report also fingerprints the linkage module and was regenerated. All four reports changed only in their source hash.
- At 129 production poses each, the rendered-body screen found no solid or coaxial penetration. The invisible 144 framing box is excluded. No detached meshes, coincident faces or loop seams were reported. Proximity warnings included 140's vertical ram shaft and 142's crank screw and central bearing. Those are separate from the actual hinge pins. The small edge step on 140's support remains. Same-body unions, continuous swept volumes and structural loads are outside these checks.
- Fourteen focused tests and four model tests passed. The synchronous 140 and 142 model tests exercise older mechanisms. The dedicated tests and production screens cover the current ones. The 144 model test had pre-existing floating-point failures, reproduced on the previous implementation. The test now allows 10⁻¹⁵ for two scalar comparisons, doubles the sample interval for the second derivative at the original tolerance and checks exact length metadata at the same timestamp. Its 48,000-step sweep passed on Node 22, 24 and 26.

```sh
node scripts/bake-silk-traverse.mjs
node scripts/review-toggle-punch-clearance.mjs
node scripts/review-silk-traverse-clearance.mjs
REPORT=docs/validation/144-assembly.json node scripts/review-lazy-tongs-assembly.mjs
REPORT=docs/validation/145-assembly.json node scripts/review-rocking-beam-assembly.mjs
node --test tests/{bored-scissor-link,silk-traverse-model,silk-traverse-gears,toggle-punch-geometry,toggle-punch-kinematics,rocking-beam-joints}.test.mjs
node --test --test-name-pattern='^movement (140|142|144|145) ' tests/models.test.mjs
node scripts/screen-production-intersections.mjs --ids=140,142,144 --samples=129 --jobs=2 --out=artifacts/p124/early/clearance.json
node scripts/screen-disconnected-parts.mjs --ids=140,142,144 --jobs=2 --out=artifacts/p124/early/screen-disconnected-parts.json
node scripts/screen-coincident-faces.mjs --ids=140,142,144 --jobs=2 --out=artifacts/p124/early/screen-coincident-faces.json
node scripts/check-loop-seams.mjs --ids=140,142,144 --json=artifacts/p124/early/loops.json --all
```

# Pass 130 · Crossed slots, safety hooks and friction pulley

Codex (GPT-6) revisited the [pass 129 findings](p129-review.md) against Brown's engravings and captions. I compared production Chrome views at opening, through the stroke and in oblique views, including close-ups of the pins, the hooks approaching and holding a stud, and the shoes during drive and overrun. All three use authored kinematics in production. None uses MuJoCo.

## [252 · Crossed slots](../public/engravings/mm_252.png)

The pins now fit the working faces of C and D. The hole dimensions account for the different bevels on the plates. Ray checks on both sides of both pins across 65 poses give 0.001 running clearance on the straight walls for a diameter-1 pin. Previously D left 0.055 and C left 0.062. The rounded ends and the roller flanges still clear. The motion follows the official animation's slope, with the existing shorter stroke of 3.6 instead of 6 to keep D below C. The centreline law omits backlash, friction and roller spin.

## [253 · Safety hooks](../public/engravings/mm_253.png)

Each hook now has one outline from the round eye, through tangent shoulders, to a single filleted elbow and tapered point. The old shank cap protruded 0.11 beyond the blade corner. The straight inner face still seats stud D. The clearance calculation uses the same outline as the plate. Across 3,601 samples the minimum signed gap was zero to rounding. The finite meshes seated within 0.00093. The barb's rake remains constrained by the approaching stud. Deployment, impact and holding are prescribed, and the hidden torsion spring models ideal shock absorption.

## [267 · One-way friction pulley](../public/engravings/mm_267.png)

The driving face is concentric with the rim. It meets a short heel concentric with the arm pin. The heel stays tangent as the arm pivots, allowing reverse slip while the shaft stands still. Each leaf bends at fixed length and returns its shoe as the rim slows. The former 1.2-second stationary reset is part of the clockwise stroke, preserving the 9.2-second cycle. Maximum arm rotation is 8° within a 9.04° heel arc. The deflection follows an inferred speed law with smooth endpoints. Friction capacity, preload and the actual load threshold remain unknown.

The old freewheel gap was 0.0341 at 6 seconds. In 481 poses the new outer edge stayed within 0.000019 of the ideal rim radius of 2. All four shoes also cleared the rendered rim by less than 0.00004 in a 65-pose surface test. The eccentric driving edge itself lifts 0.0292 at maximum slip. The freewheel test checks that the sliding direction agrees with the drag torque.

## Validation

* `node --test tests/{movement-252,movement-253,movement-267,slot-family-clearance,variable-crank-and-slot-layers,lifting-check-hook-working-parts,friction-family-working-solids,springs-catches}.test.mjs` passed 59 tests.
* `node scripts/screen-production-intersections.mjs --ids=252,267 --samples=129 --spacing=0.02` found zero rigid and coaxial penetration. For 253 the single dense run exceeded worker memory. Four runs with `--ids=253 --samples=17 --spacing=0.04 --duration=3` and `--start` set to 0, 3, 6 and 9 covered 65 distinct poses. No rigid penetration appeared. The largest coaxial depth was 2.63 × 10⁻⁸ at the off-plate return sheave axle.
* `screen-coincident-faces.mjs`, `screen-disconnected-parts.mjs` and `check-loop-seams.mjs --all` on 252, 253 and 267 found no flagged coplanar faces, detached components or loop discontinuities above tolerance. The 253 pin proximity flags are between rotating hook pins and the fixed backing, which must remain separate. These screens sample visible geometry and do not certify forces or safety.

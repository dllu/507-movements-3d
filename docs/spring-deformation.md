# Spring deformation review, pass 122

Codex (GPT-6), 2026-12-30. The review covered all 507 movements. I loaded the production models, searched the scene parts and reconstruction notes alongside the [captions](../src/data/movements.json) and [ledger](movement-status.md), then checked the spring candidates against their engravings and through their working strokes. This catches springs outside the caption, including the small leaf on the sounding weight in 247. The [animation inventory](../src/data/source-animations.json) identifies 392 as the only changed movement with an original animation.

**21 movements received visible corrections.** Two additional mechanisms, 253 and 373, keep their undrawn springs hidden but now calculate fixed-length paths. Movement 287 shares its strip renderer with the new work and retains its previous motion. Here are the family records.

| Family | Visible corrections | Other reviewed examples |
| --- | --- | --- |
| Coils, curled strips and spring-driven indexing, below | 063, 073, 357, 391, 400, 401, 416 | 035, 064, 081, 083, 096, 136, 160, 253 |
| [Catches, ratchets and hoists](springs-catches.md) | 186, 235, 240, 247, 251, 267, 278 | 188, 262, 263 |
| [Clock springs and escapements](springs-clocks.md) | 290, 291, 313 | 046, 277, 320, 321 |
| [Balance, saw and bell springs](springs-leaves.md) | 318, 319, 392, 420 | 287, 315, 317, 373, 404, 407, 499 |

The visible springs are driven by existing mechanism motion. Each strip bends from its support, or slides through an eye or along a seat where the geometry permits it. The constraints are solved at the requested playback time, so jumping between phases needs no warm-up. These corrections add no live dynamics, spring vibration or new MuJoCo bakes. The native contact studies for 073 and 313 remain validation only. The previous baked rope trajectories in 278 and 420 still supply the ropes. Their forces do not determine the spring shapes.

## Measurement and source checks

Distances are in each movement’s own model units. I compared browser views at rest and under load against the linked plates. Sampling the visible centrelines at 121 poses gave the following results. Gaps compare samples separated by at least half a nominal turn after subtracting the strip thickness or wire diameter. These are sampled estimates, with separate selected pin, seat and moving-part tests. They do not establish continuous clearance throughout an entire assembly.

| Movement | Observation and correction | Check and residual |
| --- | --- | --- |
| [063](../public/engravings/mm_063.png) | The drop shortened its carrying leaf from 1.2013 to 1.1902. Two bending modes now meet the moving tail while preserving the tangent at the stud. | Length 1.201306. The end stays in the drop and clears the stop pin. Its virtual hinge and baked event timing are unchanged. |
| [073](../public/engravings/mm_073.png) | Spring C was already an inextensible rod. The smaller guided spring B varied from 1.490 to 1.590. Its curved back now bends with fixed material intervals up to the nib shoulder. | Length 1.57087–1.57098. The last seven intervals retain the original guided taper and the contact bake. The existing tooth, nib and C contact sweep and live replay still pass. |
| [357](../public/engravings/mm_357.png) | The governor already kept its wire round, but the wire grew as L extended. The leads now seat against the lower torus and lever eye. | Length 9.1141–9.1144, sampled turn gap above 0.190. The tilt balance is quasi-static. |
| [391](../public/engravings/mm_391.png) | Scaling the coil between the studs stretched its cross-section. The two curved leads now meet the stud surfaces along their common axis. | Length 4.8588–4.8591, gap above 0.078. The selector and roller still prescribe loading. |
| [400](../public/engravings/mm_400.png) | The feed shortened a scaled mesh by 27%. The eight-turn spring now changes pitch between the carrier leg and cup floor using the same seated coil as 081. | Length 5.6358–5.6361, minimum sampled gap above 0.008. The cam prescribes the 0.32 stroke. |
| [401](../public/engravings/mm_401.png) | The returning tail curled across a previous turn. Dropping the inferred winding centre and inner anchor 0.165 lets the volute run directly to the slide pin. | Length 3.275023, gap above 0.039. The terminal tangent can turn at the pin. Slide timing is prescribed. |
| [416](../public/engravings/mm_416.png) | A varying radius and a separately stretched tail changed the metal length from 5.09 to 6.63. The keyed inner wrap now holds still while the outer turn unwinds toward B. | Length 5.869434, gap above 0.063. The tip stays one eye radius from B and clears the crank pin, key, arbor and pitman. The forming shape is inferred. The illustrative linear force law remains independent of the bent strip. |

The [tension spring](../src/simulation/tension-spring.js) solves radius from the helical wire length plus its two tangent leads. The [compression coil](../src/simulation/spring-rack-coil.js) eases the pitch at each seat. Small changes in measured polygonal length come from sampling those smooth paths. The [planar strip solver](../src/simulation/spiral-flexure.js) integrates reference chords rotated by two bending modes and solves the endpoint residual. A guided end retains its tangent. For a pin the end moment vanishes in the reference bending modes.

## Other candidates

- [035](../public/engravings/mm_035.png), [081](../public/engravings/mm_081.png) and [136](../public/engravings/mm_136.png) already vary pitch and radius at fixed wire length. Over 129 poses the smallest measured turn gaps were 0.050, 0.043 and 0.087 respectively. The 035 endpoints also stay on the carriage and bar pins.
- [064](../public/engravings/mm_064.png) already fixes its root and integrates a constant-length bending path including the follower curl. The source hashes, sampled length, follower contact and energy checks pass. Exact reproduction of its unmodified cached cam speed is runtime dependent. Node 18.19.1 reproduces it exactly. Node 26.13.1 differed by 0.000000000000000002 at the first failing sample.
- [160](../public/engravings/mm_160.png) already uses a traced, articulated bow in the baked treadle solution. [083](../public/engravings/mm_083.png) and [096](../public/engravings/mm_096.png) keep the added springs and guides out of the plate view. Their MuJoCo motion is unchanged. The 253 diagnostic spiral winds with the drum and retains length 22.53581.
- In the early plates the alternatives in 066 and 067 and the inferred pawl biases in 080, 082 and 116 have no additional visible spring. Belt leaves, loaded cords and return weights are outside this spring inventory. The other family records cover the remaining ranges, including the distinction between elastic bars and flexible pump diaphragms.

## Reproduction

Run the [deformation tests](../tests/spring-deformation.test.mjs) and the family checks linked above. The tests sample actual mesh rings, strip midpoints, attachment spans and material lengths. The existing movement suites exercise the surrounding mechanisms. All 24 affected production routes passed the loop seam and mid-cycle pop screen.

```sh
node --test tests/{spring-deformation,springs-catches,escapement-springs,leaf-spring-length}.test.mjs
node scripts/check-loop-seams.mjs --ids=63,73,186,235,240,247,251,253,267,278,287,290,291,313,318,319,357,373,391,392,400,401,416,420 --all
```

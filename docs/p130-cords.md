# Pass 130 · Constant-length cords in 405 and 419

Compared [Brown’s 405](../public/engravings/mm_405.png) and [419](../public/engravings/mm_419.png) with eight Chrome views each, including the opening, opposite strokes, a near-side view and oblique views. Both use scripted geometry in production. Neither runs MuJoCo. These are constrained motions with prescribed input, without a force or slip simulation.

## 405 · Drawing a hyperbola

Previously a fixed clockwise bight picked up almost another turn as the pencil crossed the vertex, changing the visible length from 2.728 to 3.201. The lower focus pin now pays out thread as the pencil takes it up. The knot stays fixed on the pin. Two tangent spans and two helical wraps share a constant rise per unit of unfolded length. The rule-end knot stays on the returning tangent. The slimmer pencil requires a single bored rule and eye so the edge clears the pivot.

Set the length with the pencil at the vertex, then solve its slide along the rule for each angle. Both windings remain continuous through the two vertex crossings. The finite solution and its contact speed are in `finiteCord`. The exact point-string construction in `stateAtTime` supplies the drawn reference and initial estimate. Brown gives no thread or pencil diameter. The reconstructed pencil radius .053 and pin radius .070 keep the trace within the .026 line radius. The official page supplies no animation.

- At 2,049 phases the solved 3D length was **3.094734327**, with error below 3e−14. Maximum vertical deviation from the ideal curve was **.00366**. Both vertex crossings hit the given vertex.
- At 129 phases the mesh centreline measured within .00006 of that length, including chord error. The straight strands retained over .003 clearance at their closest approach. At 33 poses sampled thread surfaces cleared the pencil barrel, lower pin, collar, rule and anchor bridge. The upper axle cleared the bored plate.
- The 129-pose production intersection screen reported only pencil contact with the drawn line, at most .006. Open wrap meshes are sampled separately in the surface test. The hand motion, winding heights and knot shapes are inferred. Tension and friction remain unverified.

## 419 · Rocking cradle

The previous fixed ratio required about 7% more transfer than B supplied. Each run now measures its straight tangent and circular wrap to the crown. Its change equals the drum angle change times the pitch radius 1.2182, positive for C and negative for D. Solve the two lengths together for shoe angle and equal post flex. The circular shoe still rolls without slip. The twist continues across the crown and stays fixed at the terminals.

Brown gives no stiffness or preload. The tall posts are modelled as lightly preloaded cantilevers. Their tips bend inward by **.00036–.004** each. The four-bar and rolling radius are unchanged. The calculated swing is **±5.593°**, close to the approximately ±6° interpolation in the official Canvas animation. Rear journals remain implicit. Loaded friction, stiffness and the ability to maintain contact are unverified.

- At 100,001 crank angles each routed length followed drum payout within 5e−15. Full transfer is **.985691** each way. Both visible curves total **3.842685**, excluding a constant .113 to each terminal centre. At 129 rendered poses the total varied by less than 4e−14, with matching strand positions at the crown, seated ends and rolling floor contact.
- The 129-pose production screen reported only the modelled joins of deforming parts. The terminal pins merge into their posts by up to .1141 and the cords seat into the pins by up to .0014.

## Reproduction

All 32 tests passed. The coincident-face screen flagged no pairs or seams. Other phases and rigid internal fits remain outside the screens.

```sh
node --test tests/movement-405.test.mjs tests/hyperbola-finite-cord.test.mjs tests/movement-419.test.mjs tests/dead-socket-cradle-solids.test.mjs
node scripts/screen-production-intersections.mjs --ids=405,419 --samples=129 --out=artifacts/p130/leaves/screen.json
node scripts/screen-coincident-faces.mjs --ids=405,419 --out=artifacts/p130/leaves/faces.json
```

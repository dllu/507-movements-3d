# Bearing, frame and hook corrections

Codex (GPT-6) rechecked [the pass 129 findings](p129-review.md) against Brown's engravings and the production browser renderer. The comparisons included opening views, oblique views during motion and close views from both sides of the joints. None of the three movements has an original site animation. All retain their previous scripted timing and use **no production MuJoCo**. Dimensions below are model units.

## [323 · Rolling parallel ruler](../public/engravings/mm_323.png)

Rotating the two symmetric bearing frames directly onto the ruler preserves the aperture and places the top and outer faces toward the viewer. All 64 triangles now agree with their normals. Previously all 64 were reversed, making a false trench in plan and invalidating the earlier penetration reading. Downward rays hit the top rails and pass through the center. Across 33 poses, the smallest sampled frame clearances were 0.19567 at the treads and 0.10373 at the hubs. The paper contact and journal play remain idealized. The general intersection screen excludes the open ruler body as a target.

## [352 · Chinese windlass](../public/engravings/mm_352.png)

The stirrup bottom and closed eye sit 0.060 lower. The bowl, bail, load, sheaves and rope path keep their positions. The entire nominal rope section clears the eye by 0.009. The upper supports meet the metal around their axle holes. The right arm stays behind the rim and cord until it can turn toward the leg.

Across 33 poses the smallest signed distance from a rope vertex to the hook eye was +0.01020, previously −0.04433 in the earlier sample. Right arm to sheave went from −0.02869 at opening to at least +0.09186 across the sweep. The left arm cleared by 0.110 and both bracket eyes by 0.060. The eyes leave about 0.002 around their axles. The linked eye and stirrup retain about 0.004, the bowl and bail 0.003 and the shank and load 0.01671. The stirrup and shank are open-ended tubes. Their ends are buried in the other ironwork. The ideal pitch law omits cord stretch, load swing and tension.

## [360 · Rocking beam and flywheel](../public/engravings/mm_360.png)

The moving beam hub turns about its fixed pin in a through bore. The rear standard now seats on the base and widens into a bored head for the shaft. The minimum sampled radial gaps over 65 poses were 0.00395 at the pin and 0.00394 at the shaft, replacing opening penetrations of 0.09419 and 0.09937. The bearing proportions are inferred. The pawl still follows a baked contact solve with assumed return acceleration. Capture and coast remain prescribed.

## Checks and scope

The production intersection screen at 33 phases and 0.04 spacing reported zero ordinary rigid penetration for all three. In 360 it still reports the fixed pawl pin in the drum and boss (up to 0.0660), the cord passing through the weight and collar (up to 0.1851) and cord contact with the drum groove (up to 0.0196). This pass leaves those interfaces unchanged. Sampled surface checks do not certify continuous clearance. The loop and coincident-face checks were clear. The attachment screen reported no detached meshes, open rod ends, slivers or overhanging lips. Its proximity warnings include intended running gaps.

The [solid-surface helper](../tests/helpers/solid-surface.mjs) measured transformed mesh vertices, edge midpoints and face centers in both directions for rigid pairs. The hook check used the changing rope vertices against the eye, plus a separate bidirectional finite rope test at 17 poses.

```sh
node --test tests/movement-{323,352,360}.test.mjs tests/drawing-ruler-solids.test.mjs tests/one-way-clutch-working-solids.test.mjs
node --test --test-name-pattern=352 tests/cord-traverse-working-solids.test.mjs
node scripts/screen-production-intersections.mjs --ids=323,352,360 --samples=33 --spacing=0.04
```

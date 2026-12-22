# Pulley blocks and tackle, 012–022

Codex reviewed the local engravings against the production loader in the default
view, two close obliques including the rear, and a rotated view one third of the
way through the cycle. The initial comparisons confirmed the box joints and
angular sack noted in the [pass 109 audit](p109-audit-001-170.md).

## Changes and evidence

- **012.** The engraving contour tool on crop `195,371,111,144` found the
  sack and rope in the same ink component. The sack spans roughly 88 by 117
  pixels, with its tie about a quarter of the way down. Four tangent cubic
  curves now describe the rounded bottom, belly, shoulders and pinched mouth.
  The model retains the existing load envelope and assumes circular sections.
  The rendered rope tip seats about 0.010 into the lip. Cloth folds and
  deformation remain idealized.
- **012, 013 and 015–022.** Each stirrup is a single closed strap. The
  flat cheeks flare into bored eyes concentric with the actual axle. Concentric
  arcs carry the same thickness around the bends. The extrusions meet at
  common rectangular sections with the interior faces removed before welding.
  The double-ended blocks share their central eyes. In **018** a single pair
  of cheeks carries both fixed axles, including the small lateral offset
  between them.
- **017.** The crossing rope requires the carrier sheave to run 0.32 forward
  of the fixed rope. Two tangent reverse bends take the rear cheek out to
  support the eye, replacing the projecting end of the crossbar. The falling
  rope remains vertical and the axle length is unchanged. The offset suspension
  remains an assumption. Free tipping under load is outside this model.
- **014.** Both old surfaces had radius 0.54, but the 124° crown ended
  about 0.063 inboard of the widest part of each cheek. The new case has
  straight sides and matching half-elliptic ends, open mortises and a crown
  spanning the full width. Partitions end at the inner arch. The becket moved
  0.12 up the same rising strand so its foot seats about 0.015 into the
  reshaped cheek and its eye remains open.

## Motion references and limits

The [original site](https://507movements.com/mm_012.html) has canvas animations
for 012, 013 and 015–022. Comparing phases 0 and 0.4 confirmed the moving
sheaves and the sense of load and carrier travel. The animations often
show pierced wheels and extend the stroke beyond the 3D reconstruction.
The models follow the plain wheels of the engravings, with shorter prescribed
travel and inferred clearance in depth. [014](https://507movements.com/mm_014.html)
has no canvas animation. Its four-over-three arrangement retains seven
supporting parts including the standing end, while the caption rule gives six.
[015](https://507movements.com/mm_015.html) retains a fixed becket and six
supporting parts where the caption gives seven. Motion stays analytical
throughout, with no production MuJoCo. Elasticity, friction, free swing,
fleet-angle slip and loaded contact remain outside these checks.

## Verification

- `scripts/screen-faceting.mjs --ids=12-22` flagged no machine meshes.
  The separate figure category is outside this pass.
- A topology probe at 0.000001 position resolution found exactly two
  oppositely wound incident triangles at each edge of all 28 stirrups.
  The regression tests check closure and cast 12 rays around each pin at
  two radii to verify the bore and the surrounding metal.
- The rendered rope vertices clear the modeled straps and case plates at
  30 poses for 012–015 and 32 poses for 016–022. These are sampled checks
  of the changed hardware. They do not certify every triangle pair or every
  phase. Existing rope seats, hook contacts and the assumptions in the
  [earlier belt review](belts-1-23-review.md) remain separately scoped.
- All 49 tests in `belts-1-23-clearance`, `hoist-assemblies`, `hoist-hardware`
  and `white-pulleys` passed. All 11 individual movement tests for 012–022
  in `models.test.mjs` passed.

# Remaining movements: family passes

The [507-row status ledger](movement-status.md) is the current per-movement
reference. Read its evidence before selecting a family and update the affected
rows in every progress commit; the historical pass notes below may be superseded.

The review queue is now **183–507, grouped into 20 component families** rather
than one drawing at a time. Every number has one primary queue owner; a family
assignment is not a claim that its existing simulation is correct. Previously
reviewed movements remain reusable references, with their documented residuals.
The executable inventory is [movement-batches.mjs](../scripts/lib/movement-batches.mjs).

## Pass 112 · Plate outlines and castings

The [geometry review](p112-geometry-review.md) covers two catalogue screens
and 22 revised movements. The plate overhang screen also reports genuine
attachments. Compare those with the engraving before changing any more
parts. Rear wedges lying in the same plane as a sector need a separate
source or visual check, as [223](p112-sectors.md) illustrates.

## Fifty-second pass (visible-flaw reassessment)

The ledger now separates **visible flaws** from **invisible limits** and rates
every row ✅ reasonable or 🟡 minor. The user's own defect list (63, 73, 84, 88,
91, 98, 99, 107, 117, 135, 137, 148, 149, 183, 186–189, 191, 192, 196, 198) was
fixed first. Then lanes m1–m14 worked through the minor rows (reviews
`docs/m1-…` to `docs/m14-…-review.md`). The count went from 78 minor to 14,
with 493 reasonable and none flawed. Each remaining minor row states its
visible difference and the reason it is forced. Examples: 137's opposite
dimples need more span than a two-roller fork allows, 211's one-turn index
needs a 99° toothed arc, 84's drawn slots cap the rack's walk, and 195's worm
across the face cuts curved spaces. The framing-only rows (269, 384, 504) are
small in frame because their full sweep must stay in view.

## Fifty-first pass

Nine parallel lanes matched about 110 movements more closely to their plates
(lane reviews `docs/lane1-…` to `docs/lane9-…-review.md`): rebuilt views such as
308, 445/446, 347 and 211; square or plate-counted teeth (24, 39, 73, 214, 239);
undrawn frames, weights and markers removed; and many working intersections
cleared (for example 247, 269, 277, 292, 304, 306, 307, 351, 411, 418). Every
changed row was re-captured and inspected by the primary agent before its ledger
update. A read-only [visual audit](visual-audit-pass51.md) of all 507 captures
then listed the remaining concrete mismatches (white index stripes, ground
shadows, undrawn slabs and gallows, oblique cameras, spoked wheels drawn as
discs); the wave-2 lanes work through that list by factory file. Known open
work includes 183/184's quadrant transfer overlaps, 217's heart groove, 269's
cut-back rack teeth and 295's rim-arc close-up.

Captures should use a dev server with file watching disabled
(`server: {hmr: false, watch: null}`), restarted before each batch, because
concurrent edits reload a watching server mid-capture.

## Forty-ninth family pass

234/298/299/302 share one corrected crown wheel and pallet set: saw teeth,
side-correct pallets and a clean 513-phase rendered-solid audit, with a focused
negative-control test. See the [verge review](verge-crown-family-review.md).
303 now has Graham's narrow teeth, a baked swept-cut D–C–E anchor with
side-correct pallets, a rotating arbor and a pendulum behind the wheel; see the
[303 review](graham-303-anchor-review.md). Visual inspection of the other rows
without finite reviews queues 311's planar diamond arms and 300/301's thin
hooked Debaufre teeth and side-on 301 framing; their intersection status
remains unknown until audited. Both are now corrected, with 309–312: see the
[Debaufre](debaufre-300-301-review.md) and
[gravity escapement](gravity-escapement-309-312-review.md) reviews. The 309 and
312 frames, absent from the plates, are removed by source presentation.

`AGENTS.md` now asks each movement to match its engraving: initial camera
angle, part shapes, and no parts the plate does not show. Movements whose
factories are not otherwise being edited can use the data-only
[source presentation](../src/data/source-presentation.js) table (upright
rotation, plate view direction, removal of undrawn parts by role), applied for
both loading paths by `applyDisplayTiming`; re-measure display profiles after
changing an entry. 234 is the first entry; 234 and 303 also lost their undrawn
frames.

A new relative-motion screen, `scripts/screen-body-intersections.mjs`, groups
meshes into rigid bodies by constant relative transforms and checks closed
meshes of different bodies for sampled penetration. It separates coaxial
(missing bore/nested sleeve), fluid and deforming pairs from working solids;
`scripts/show-body-intersections.mjs ID` lists every pair. The first full run
([summary](validation/body-intersection-screen-pass49.json)) flags 272
movements with solid overlap above 0.01, 206 of them rows the ledger lists as
clear in their own scoped checks; those rows now disclose the finding. Triage
them family by family (intended soft contact and rope wraps versus real
faults) before changing any status. 41 timed out and needs a longer budget. It is triage, not
certification: open shells are only sources and phases/spacing are sampled.

The 17 tests that already failed before this pass are repaired without
geometry changes: floating-point bounds sized to measured noise, historical
evidence pinned to its source commit (`tests/helpers/historical-source.mjs`),
seven saved audits regenerated by their own scripts (bit-identical results),
and two stale checks (226 bore, 058/059 normals) corrected.

## Forty-eighth family pass

Fifteen more movements received independent production/source visual review:
151, 165, 171, 173, 183, 184, 294, 295, 296, 306, 307 and 502–505. The ledger
records source-fit limits separately from whether an inspection occurred.
173's full-motion framing and 505's source start are corrected; 502–504 framing,
294/295 rims, 183/184 structural joints and 296 finite engagement improve.
307 has qualified resting interfaces only. 306's working geometry is unchanged.

Next contact work must solve 183/184's coupled release/weight transfer and
306/307's finite aperture/driver laws. Do not cut a clearance envelope that
removes the active driving face, or preserve an incompatible old smoothstep.
296's geometric engagement is now qualified within its recorded scope; passive
energy balance remains open. 502 engagement/source proportions, 503 source cone
depths and 505 carrier/fixed-member clearance remain targeted gear follow-ups.
396's F-detent behavior and 402's upper holding branch remain queued.

## Latest outcome: forty-seventh family pass

195/207 now have finite working feed teeth and bored assemblies; 293 has baked
finite duplex contact; 297 uses qualified MuJoCo-derived playback with an explicit
offline overlap projection; 506/507 have source-oriented connected supports.
The six rows in the [ledger](movement-status.md) link their independent Astra
visual reviews and remaining limits. See [review progress](review-progress.md).
296's detached-pallet/fork law, 396's F-detent behavior and 402's upper holding
branch remain concrete follow-ups. Historical entries below are superseded only
for the interfaces actually qualified by the newer reviews.

## Passes

1. **Screen the whole queue.** Check construction, finite geometry/transforms,
   CPU update cost, geometry size and obvious source/motion discrepancies. Read
   the caption and check the original site's animation when one exists. Record
   unavailable animations instead of inventing an oracle. Fix crashes first.
2. **Correct shared components in batches.** Reuse solid worms, involute gears,
   conical bevels, bored joints, shafts, slots and ropes. Fix ratios, constraint
   closure, clearances, playback continuity and framing before decorative detail.
   Analytical gears and determinate linkages stay analytical.
3. **Solve contact-dependent families.** Use MuJoCo for catches, pawls, friction
   transfer, impacts and other genuinely passive degrees of freedom. Validate
   one reusable mechanism with contact-disabled and timestep controls, then
   validate each variant's changed dimensions/contacts. Bake expensive geometry
   and trajectories for browser playback. Similarity alone is not validation.
4. **Finish visual exceptions.** Extract irregular visible contours with the
   [CV tool](engraving-extraction.md), then fit intended circles, lines, sine
   waves or other mechanical curves. Reconstruct occlusions explicitly. Preserve
   mechanical intent instead of copying hand-drawn or perspective distortion.

For each family, publish the useful correction and a short residual list after
focused mechanism tests and browser inspection. Reserve exhaustive collision
sweeps and dense contour fitting for a specific unresolved contact or visible
failure. Do not keep an independent family waiting for one difficult latch.

## First parallel batch

- **195/207:** replace spring-like worms with one shared solid thread component;
  preserve analytical feed directions and tooth-count ratios.
- **220/230:** fix shaft/hub interference and full-cycle framing using shared
  shaft placement; retain analytical linkage constraints.
- **CV tooling:** threshold, contour hierarchy, ROI selection and simplified
  SVG/JSON extraction with overlays, keeping inferred edges separate.
- **Coordination:** inventory all remaining movements and run the cheap screen.

183–184 remains an explicit contact reconstruction exception. The local passive
quadrant prototype's first 36-second trial stalls on return (piston ends near
−0.593 instead of −1.388); it is not production and does not block these batches.
181–182's wider lower catch head also remains a source-fit residual.

## Breadth pass after the escapement corrections

The thirty-second pass covers these independent families:

- **329/331, piston guides:** reuse `piston-guide-parts.js`, finite slots and bored
  links; compare the epicyclic transmission with the corrected internal gearing.
  Their determinate motion can remain analytical.
- **375–377, edge runners and treadwheels:** reuse bored journals and closed wheel
  geometry. Start with the solid bearing/axle overlap in 376 and finite runner,
  pan and tread interfaces; keep inferred gait and driving loads explicit.
- **227–229/254, chains and sprockets:** share pitch, link-plane and articulation
  checks, bored hubs and the swept-pocket construction used for 462. Separate
  finite geometric engagement from any future loaded-chain dynamic study.

The scoped results are recorded in `review-progress.md` and the linked family
reviews. Their remaining dynamic/contact limitations are not a claim of complete
mechanism qualification.

## Thirty-third pass

The following lanes now have scoped corrections recorded in `review-progress.md`.
377 also receives a finite gait follow-up. Remaining loaded-contact limitations
are recorded separately from the corrected geometry and motion.

- **378/416/420, saw and spring-return treadles:** corrected rope grooves, bored
  pivots, finite spring attachments and actual hammer/lip alignment. 416 now
  follows the source's curled spring silhouette; elastic and impact laws remain
  prescribed.
- **267/280/413, friction transmissions:** corrected finite arm/rim engagement,
  the travelling jaw's linkage and clamp surfaces, and mating screw threads.
  Passive holding/traction and loaded rubber deformation remain open.
- **351/353, stamps and trip hammers:** corrected involute lifting teeth, guide
  and journal passages, rounded hammer tail and finite striking faces. 351's
  release and pickup still interfere; 353 retains idealized impact and return.

## Thirty-fourth pass

- **364/397/398, groove and roller drives:** own
  `authored-orthogonal-roller-indexers.js`, `authored-intermittent-shuttle-drives.js`
  and `authored-cam-rocking-drives.js`. Reuse recessed channels, finite plates and
  bored links. 397 currently depicts its slot as two solid tubes on the same
  locus as the pin; 364's roller is wider than the nominal flank spacing.
- **360/361/415, mechanical clutches:** own `authored-oscillating-drum-ratchets.js`,
  `authored-axial-pin-clutches.js` and `authored-dickson-reversible-drives.js`.
  Reuse finite pawls and friction-drive interfaces. 361's engaged dog angles
  coincide while the finite pins overlap axially, rather than meeting on
  opposing working faces.
- **383/388, material-feed rollers:** own `authored-textile-dressing.js` and
  `authored-planer-feeds.js`. Reuse rope tangency, bored journals and finite feed
  teeth. 383's web is tangent to radius 0.62 while its actual central roll radius
  is 0.5642; its brush boxes also overrun their stated contact radius.

These three independent lanes form one bounded correction batch. Their new
source/geometry evidence belongs in the linked family reviews;
passing prescribed motion does not establish passive load or material behavior.
364's generated groove retains a measured 0.00315045 finite-mesh interference
near its mouth. Keep that tessellation/contact residual queued separately from
the corrected open topology in 397 and recessed source-arc walls in 398.
The parallel 351 MuJoCo study is reproducible, but its pickup changes under
timestep refinement and it remains offline. It does not hold up these lanes.

All 88 focused checks, the final build, eight-model construction screen and
eight packaged desktop/playback/mobile cases pass. Both 397/398 cases also
pass against the final rebuild after their camera and pivot presentation fixes.
The full review remains active; these checks do not close the explicit contact
and passive-load residuals above.

## Thirty-fifth pass

- **363:** source-proportioned rocking supports, bored moving and fixed pivots,
  and clear full-cycle framing; preserve the official cosine swing.
- **384:** closed mating screw threads, connected wheel spokes, actual paper
  contact and a flat pigment trace; retain the disclosed axial scrub.
- **385:** bored sockets and articulated, axially separated toggle eyes with
  captured pins. The source mechanism closes through a hanging weight.
- **364 follow-up:** cosine-cluster the existing groove samples at the steep
  mouth shoulders. This supersedes the thirty-fourth pass's measured mesh
  penetration: shifted finite-surface checks now have positive clearance in
  both directions, without changing cutter allowance or mesh size.

All 50 focused checks, the final build, four-model screen and four packaged
checks pass. The full review remains active; finite sampling does not establish
continuous nonpenetration or validate passive forces.

## Thirty-sixth pass

- **192–194:** real blind guides and clear front-side shaft/pinion interfaces.
  192/193 additionally reuse 036's cutter for offline complementary tooth
  cavities, with positive sampled clearance and close faces through reversals.
  194 retains its disclosed finite pin-row contact defect.
- **242–243:** coherent brake slack/load ordering, actual strap pin joints,
  close pulley working surfaces, clear belt twist exits and flat moving marks.
- **212/215:** corrected finite locking geometry, removed expanding bevels and
  bored fixed supports. These remain partial because of the specific working
  stroke/handoff faults below.
- **246:** real bar/slide passages, captured joints and paper-contacting pencil
  and tracer, preserving the exact analytical copying law.

All 81 focused checks and the final build pass; the eight-model construction
screen has no flags. All eight packaged desktop/playback/mobile checks pass.
The [progress record](review-progress.md) and linked family
reviews distinguish geometric corrections from prescribed dynamics.

## Thirty-seventh pass

194, 214, 215, 251 and 253 now have scoped corrections in the linked
[review progress](review-progress.md): generated finite pinion and involute
profiles, keyed stop fingers, a compatible finite mouth handoff, and load-facing
hook surfaces with bored joints. All 76 focused checks, both production builds,
five-model screens and six packaged browser cases pass. Expensive tooth cutting
and mouth contact reconstruction remain offline.

194 retains a 0.00821 sampled working gap; a discontinuous terminal seating law
was rejected. 251's edge release and 253's deployment/arrest are prescribed,
not passive-load validated. 215 uses a selected contact branch with assisting
preload on reverse motion and a 0.000022 final-lock tolerance. 212/213 are
unchanged. These residuals should not block breadth
work on independent families.

## Contact follow-up queue

These are current-code findings, not claims that the movements have never been
reviewed. Prioritize working faces, compatible motion and force direction over
additional support detailing.

- **194, radial pin mangle:** the generated profile clears the old 0.064059
  penetration, retaining full pins and seats. Jointly reconstruct terminal
  pin placement, working flanks and guide/phase transition to close the 0.00821
  working gap without the rejected 0.02211-radian pickup jump. Preserve finite
  drive moment and the source's equal opposite main-run rates.
- **212/213/215, finite indexing and handoff:** scoped factories in
  `authored-intermittent.js`. 212 has 0.001007 midstroke overlap but about 0.034
  clearance earlier/later under its linear schedule. A finer
  [local phase study](geneva-212-phase-feasibility-review.md) clears the
  midstroke pose with unchanged profiles; continue that branch before cutting
  geometry. 213's quintic index law gives about 0.09365 pin/tooth penetration,
  and a [finite-width study](split-rim-213-feasibility-review.md) proves the
  unchanged pin cannot fit a regular gap even at its best phase. Its tooth
  geometry and indexing law must be reconstructed together. 215's former
  0.029991 source-mouth
  interference is superseded by the baked mouth/phase correction; its remaining
  task is passive branch and force validation, including reverse preload.
  Reconstruct 212/213 contacting branches while preserving real load faces
  and terminal stops. Keep each
  correction independently publishable; use a passive study where branch/load
  selection remains uncertain.
- **251/253, lifting and arresting hooks:** finite working faces now clear and
  their reaction directions support initial retention/arrest. A future native
  study should resolve 251's finite-load edge release and 253's passive
  deployment, impact and holding. Use the corrected geometry as its starting
  point; the current prescribed demonstrations do not certify those dynamics.

The 251/253 full source HTML contains no `add_model` or `mm_present` definitions;
these use captions and engravings. 212/215 have actual inline animation models,
which remain motion references rather than proof of finite contact. Check model
registration, not the initial HTML availability class; the repository's
`index-source-animations.mjs` follows that distinction.

214's former 0.062–0.108 tooth overlap is superseded by the generated involute
pair and bidirectional checks in the thirty-seventh pass. 211's sparse checks
found no penetration, but do not establish passive triggering.

## Thirty-eighth pass

231/232/271/284 now have scoped corrections in the linked
[review progress](review-progress.md). Finite stepped hooks engage the rack,
the saw-feed nose drives a real flank, and the retaining click has actual seated
contact. Shared bored joints, rack gearing and camera fitting support the pass.
All 50 focused checks, the final build, four-model screen and four packaged
browser cases pass. This does not complete their passive loaded dynamics.

## Thirty-ninth pass

197/198/199/232 now have scoped corrections in the linked
[review progress](review-progress.md). Offline mangle profiles eliminate the
measured tooth interference, working guides and shaft passages have finite
geometry, and a short drawing tip replaces 232's penetrating long curve.
All 41 focused checks pass. The full review remains active: prescribed motion
and finite geometric contact are separate from passive-load qualification.

## Fortieth pass

197/225/235/236 now have scoped corrections in the linked
[review progress](review-progress.md). Finite pawl reactions turn the wheels
in the intended direction, return/handoff paths clear the teeth, and 197
matches its source motor direction. The final 58 focused checks, build,
four-model screen and four packaged browser cases pass. Passive load behavior
is still separate from the corrected geometric transmission.

## Forty-first pass

237/240/241 now have scoped finite-contact corrections in the linked
[review progress](review-progress.md). Offline sphere and stop envelopes close
working interference and depth gaps; non-expanding extrusions preserve 241's
curved driver and click faces. All 39 focused checks, both bake checks, the
production build, three-model screen and packaged browser cases pass. Passive
bias, impact and loaded holding remain explicitly distinct from these results.

## Forty-second pass

233/239 finite-stop corrections are pushed as `3f9f767`: useful lantern
contacts, an involute gear and opposed retaining lands, real bores, complete
wheels and source-facing views. All 26 focused checks, production build,
construction screens and both packaged desktop/playback/mobile cases pass.
238's finite star/pallet reconstruction is a partial correction: clean seven-tip
wheel, connected C support and clear journals, with B's loaded impulse still
unresolved. Its 13.1% profile-area reduction and shortened B are explicit source
assumptions. See the [contact review](seven-tooth-238-contact-review.md).
All 40 focused checks and three packaged desktop/playback/mobile cases pass;
both offline geometry bakes reproduce byte-identically. These checks do not
qualify 238's remaining B contact or the prescribed passive dynamics.

The parallel [212 phase](geneva-212-phase-feasibility-review.md) and
[213 width](split-rim-213-feasibility-review.md) studies are pushed as
`74940a7`. They distinguish a narrowly feasible unchanged-profile pose from
a true finite-pin obstruction; neither study changes production playback.

## Forty-third pass

- **212:** an analytic finite drive/hold/lock branch replaces the incompatible
  linear interpolation without relieving the working profiles. Actual lock
  capture is at 54.78°. Reverse bias, impacts and dead-center loading remain
  explicit limits. See the [contact review](geneva-212-contact-review.md).
  The 2026-10-01 follow-up replaces reverse bias with an opposite-face pushing
  branch, retaining both profiles and continuous pocket capture. Loaded
  capture, prescribed holding during clearance, and impacts remain qualified.
- **213:** offline finite-pin reconstruction supplies separate retaining paths
  for both directions and retains the terminal rims. Shorter scalloped teeth
  and reversal hysteresis are reconstruction differences, not an exact tracing.
  See the [contact review](split-rim-213-contact-review.md).
- **294–295:** the candidate cleared all teeth but skipped the exit impulse;
  it was rejected. Production discloses the remaining intersections and the
  point inside each tooth that the old law follows. The
  [contact study](cylinder-escapement-contact-study.md) supplies a reproducible
  next step; this family is still mechanically unresolved.
- **Loading:** split the common intermittent core from 19 independent recorded
  mechanisms. Fresh 233/75 pages request about 3.1/3.3 MB of JavaScript instead
  of 18.5 MB. The [loading review](family-loading.md) records exact measurements
  and compatibility checks across all 507 movements.

## Forty-fourth pass

- **238:** the finite B corner now follows the actual cleaned wheel flank, with
  unchanged baked profile and correct impulse normal. C clearance and passive
  capture remain explicit limits. See the [follow-up](seven-tooth-238-loaded-branch-review.md).
- **199:** the unactuated native rack study reproduces coasting and reversal,
  but timestep and repeat-cycle controls disagree. Preserve production and keep
  the [study](partial-lantern-native-study.md) experimental.
- **294–295:** a curved tooth with inner point/outer heel and rounded shell now
  supplies both geometric impulse branches and clear neighboring transfer. The
  small running clearance, balance schedule and finite drops remain prescribed;
  loaded dynamics are open. See the [finite-contact review](cylinder-escapement-finite-contact-review.md).
- **Loading:** ordinary gears now load independently of 19 delegated models;
  belts and Entwistle gearing share a small direct miter-geometry import. See
  [measured response sizes and checks](family-loading.md).

## Forty-fifth pass

- **204:** finite closed/bored friction bodies and end parts, flush indicators
  and clear bearing posts. See the [working-surface review](skew-friction-204-review.md).
- **371/394:** source-facing connected structures and finite guide passages;
  394's working guide walls retain the full flanges. Both tooth meshes remain
  wrong, with measured witnesses in the [review](reversing-transmission-371-394-review.md).
- **247/278:** actual probe/eye/joint passages and finite retaining seats;
  247 releases under the unilateral gravity condition with continuous launch
  velocity, while 278's pawls seat on the rack lands. See the
  [release review](release-mechanism-247-278-review.md).

## Forty-sixth pass: working tooth and pallet defects

- **371/394:** generated finite tooth bars and rack flanks now clear the prior
  body/tooth witnesses while retaining actual useful driving-face normals.
  Offline cutter detail is reduced for playback; the 371 model uses 102,516
  visible triangles. See the [working-profile review](reversing-transmission-tooth-contact-review.md)
  for backlash, shortened terminal teeth and the prescribed frictional handoff.
- **320/321:** offline click tables preserve the prior finite geometric paths;
  321's warmed mean CPU update falls from 0.92 to 0.17 ms. 320's chain remains
  the dominant update cost. See the [clock review](maintaining-clock-family-review.md).
- **396, Reed escapement:** attached finite F/G/J pallets and an adaptively baked
  contact path replace the detached nominal contacts. F's strict detent-only
  action and the fork coupling remain unresolved. See the
  [finite-contact review](reed-396-finite-contact-review.md).
- **402, Guernsey escapement:** compact relieved teeth, sided pallets, involute
  sectors and bored shafts replace the measured enclosing-tube intersections.
  Upper holding and early lower impulse still separate under the retained timing;
  the failed continuation study was not installed. See the
  [finite-contact review](guernsey-402-contact-review.md).

396/402 have no registered source animation. Both now have effective source-facing
cameras, hidden ground, disabled fog and a six-second minimum display cycle.
Their remaining working-law defects stay queued independently of the corrected
geometry and successful sampled clearances.

The next reusable pallet candidates are **293/296 and 297**. A fresh read-only
293/296 check reproduces 293's radial-tooth/roller intrusion of 0.007035 and
crown-pin/pallet intrusion of 0.044947; 296 still separates its pallets axially
from the wheel. Rebuild useful lock/impulse and fork entry together, rather than
lowering the old boxes into the tooth path. Evidence:
`/dev/shm/family46-next-293-296.json`.

297's sparse current-state check reproduces pin/pallet intrusion of 0.058 and
front-ring/pallet intrusion of 0.14133. Both active faces have the wrong reaction
sign; release is scheduled 0.12 inside the finite pallet ends and resets the
outgoing wheel speed to zero. Its next lane should combine clear axial layers,
source-sized sided pallets/end caps and contact-selected release with inherited
velocity. Simply reversing the flat C face needs a contact beyond its finite
length. Read-only handoff: `/dev/shm/297-next-pass46-triage.md`.

212's loaded dead-center capture and 213's source tooth fit and passive
friction/impact response remain follow-ups. The legacy gear bundle has now been
split. 232's prescribed rocking-carrier branch,
225/235/236's passive pawl bias and loaded transfer, 237/240/241's prescribed
bias and ideal impact assumptions, 231's proportions,
271's pickup holding/impact and omitted cord, and 284's loaded transfer/finite
observation window remain follow-ups. 236's source fit is approximate around
its inferred corner seat and initial handoff phase. Keep the broader goal
active until these and the remaining movement reviews are actually resolved.

## Running the screen

```sh
node scripts/screen-movement-batches.mjs
node scripts/screen-movement-batches.mjs --batch=worm-drives --out=/dev/shm/worm-screen.json
node scripts/screen-movement-batches.mjs --ids=195,207,220,230 --timeout-ms=20000
```

Each model runs in its own timed process, so one pathological constructor does
not block the queue or retain geometry in the next model. Output is checkpointed
after every movement in `/dev/shm` by default. Run against settled files; rerun
any entries affected by concurrent edits. CPU timing excludes module import,
GPU rendering and browser loading. The screen also flags scene growth and new
geometry identities during playback, catching accidental per-frame mesh creation.
The screen records `sampledPeriod` and uses a declared full mechanism period
when it exceeds the display beat (for example, all nine revolutions of 371).
These are triage flags; intentional dynamic geometry may legitimately trigger them. Draw-call counts are estimates. Forty-nine
finite update samples catch gross failures, **not** clipping, contact correctness,
source fidelity or physics validity. Timing flags are triage thresholds, not
performance guarantees.

## Family inventory

<!-- Generated from scripts/lib/movement-batches.mjs; edit that inventory first. -->

| Family | Movements | Default method | Reuse candidates |
|---|---|---|---|
| catches-and-clutches | 183-184,186-189,217-218,247,251,253,267,277-278,280,360-361,385,415 | contact-bake | [mujoco-diagonal-catch](../src/simulation/mujoco-diagonal-catch), [finite-plate-geometry.js](../src/simulation/finite-plate-geometry.js) |
| valve-linkages | 185,418 | analytic | [authored-locomotive-valve-gears.js](../src/simulation/authored-locomotive-valve-gears.js), [authored-marine-valve-gears.js](../src/simulation/authored-marine-valve-gears.js) |
| screws-and-clamps | 190,260,266,275,285,366,379-382,389,399,493-494 | mixed | [bored-worm-geometry.js](../src/simulation/bored-worm-geometry.js), [mujoco-screw](../src/simulation/mujoco-screw), [mujoco-bench-clamp](../src/simulation/mujoco-bench-clamp) |
| noncircular-and-variable-gears | 191,196,201,205,208-209,219,221-224,414 | mixed | [noncircular-gear-geometry.js](../src/simulation/noncircular-gear-geometry.js), [stepped-sector-geometry.js](../src/simulation/stepped-sector-geometry.js) |
| mangle-and-reversing-racks | 192-194,197-199,216,269,371,394 | contact-bake | [mangle-gear-geometry.js](../src/simulation/mangle-gear-geometry.js), [mujoco-endless-rack](../src/simulation/mujoco-endless-rack) |
| worm-drives | 195,202,207,264 | analytic | [bored-worm-geometry.js](../src/simulation/bored-worm-geometry.js), [helical-gear-geometry.js](../src/simulation/helical-gear-geometry.js), [worm-wheel-profile.js](../src/simulation/worm-wheel-profile.js) |
| bevel-and-epicyclic-gears | 200,226,412,495,502-507 | analytic | [bevel-geometry.js](../src/simulation/bevel-geometry.js), [coaxial-gear-geometry.js](../src/simulation/coaxial-gear-geometry.js), [band-epicyclic-geometry.js](../src/simulation/band-epicyclic-geometry.js) |
| slots-and-crank-couplings | 203,210,220,230-231,252,268,273,279,282-283,348,350,354,401,417,419 | analytic | [authored-offset-crank-slots.js](../src/simulation/authored-offset-crank-slots.js), [linked-variable-crank-motion.js](../src/simulation/linked-variable-crank-motion.js), [mujoco-scotch-yoke](../src/simulation/mujoco-scotch-yoke) |
| friction-drives-and-brakes | 204,242,244,250,262-263,265,270,365,372-373,388,413 | mixed | [grooved-friction-geometry.js](../src/simulation/grooved-friction-geometry.js), [authored-cone-friction-drives.js](../src/simulation/authored-cone-friction-drives.js) |
| ratchets-and-indexers | 206,211-215,225,232-233,235-237,239-241,271,284,364,390-391,397-398,491 | contact-bake | [pull-pawl-geometry.js](../src/simulation/pull-pawl-geometry.js), [mujoco-reversible-click](../src/simulation/mujoco-reversible-click), [mujoco-rack-rectifier](../src/simulation/mujoco-rack-rectifier) |
| chains-belts-and-pulleys | 227-229,243,254-259,352,358-359,362,368,374,383-384,392,496 | analytic | [belt-geometry.js](../src/simulation/belt-geometry.js), [rope-kinematics.js](../src/simulation/rope-kinematics.js), [fusee-geometry.js](../src/simulation/fusee-geometry.js) |
| cams-and-followers | 272,276,281,286,400 | mixed | [mujoco-heart-cam](../src/simulation/mujoco-heart-cam), [mujoco-grooved-heart](../src/simulation/mujoco-grooved-heart), [wave-cam-contact.js](../src/simulation/wave-cam-contact.js) |
| escapements | 234,238,288-314,320-321,396,402 | contact-bake | [finite-plate-geometry.js](../src/simulation/finite-plate-geometry.js), [authored-deadbeat-escapements.js](../src/simulation/authored-deadbeat-escapements.js) |
| governors-and-inertial-devices | 274,287,315-319,355-357,369 | mixed | [mujoco-ball-governor](../src/simulation/mujoco-ball-governor), [mujoco-crossed-governor](../src/simulation/mujoco-crossed-governor) |
| drawing-and-measuring-linkages | 246,322-325,349,367,403-411 | analytic | [authored-linkages.js](../src/simulation/authored-linkages.js), [authored-drawing-instruments.js](../src/simulation/authored-drawing-instruments.js) |
| piston-guides-and-engines | 326-347,421-429 | mixed | [mujoco-crank-slider](../src/simulation/mujoco-crank-slider), [mujoco-scotch-yoke](../src/simulation/mujoco-scotch-yoke), [authored-beam-engine-parallel-motions.js](../src/simulation/authored-beam-engine-parallel-motions.js) |
| impacts-and-treadles | 351,353,363,375-378,416,420,470-472 | contact-bake | [mujoco-treadle](../src/simulation/mujoco-treadle), [wiper-stamp-geometry.js](../src/simulation/wiper-stamp-geometry.js) |
| spatial-and-folding-linkages | 245,248-249,261,370,386-387,393,468,489-490,492 | analytic | [authored-joints.js](../src/simulation/authored-joints.js), [authored-pipe-couplings.js](../src/simulation/authored-pipe-couplings.js), [rope-kinematics.js](../src/simulation/rope-kinematics.js) |
| water-wheels-and-fluid-rotors | 430-438,441-443,447,469,474,484-488,497 | fluid-analytic | [authored-horizontal-overshot-water-wheels.js](../src/simulation/authored-horizontal-overshot-water-wheels.js), [authored-screw-propellers.js](../src/simulation/authored-screw-propellers.js) |
| pumps-valves-and-fluid-storage | 395,439-440,444-446,448-467,473,475-483,498-501 | fluid-analytic | [authored-lift-pumps.js](../src/simulation/authored-lift-pumps.js), [authored-double-acting-pumps.js](../src/simulation/authored-double-acting-pumps.js), [authored-gasometers.js](../src/simulation/authored-gasometers.js) |

“Mixed” means analytical motion first, with native studies for the specific contact or dynamic uncertainty. Fluid models need explicit pressure/volume/flow assumptions; MuJoCo alone does not validate fluid behavior. Reuse candidates are starting points to inspect, not universally compatible drop-in parts.

## First screen results (2026-09-15)

All 325 authored factories constructed and produced finite geometry/transforms
at the 49 sampled poses. Movement 198 initially read an intermediate concurrent
save; its settled-file rerun passed. None exceeded the coarse triage thresholds.
This is a CPU-only sample on this workstation, run alongside other work; it does
not establish smooth GPU rendering or physical correctness.

| Measurement | Highest observed | Next candidates |
|---|---|---|
| Factory construction, excluding imports | 416: 264 ms | 196, 192, 193, 221 |
| 95th-percentile CPU update + world matrices | 320: 6.25 ms | 261, 352, 358, 390 |
| Estimated mesh draw calls, excluding shadow passes | 506: 438 | 507, 319, 436, 264 |
| Rendered model triangles | 188: 160,756 | 264, 507, 435, 506 |

The production build's initial main chunk is **26.31 MB (9.16 MB gzip)**.
`engine.js` and `model-loader.js` eagerly import the registry, which imports all
remaining authored families. Separating the application shell and loading the
requested family on demand is a shared loading-performance task. The CPU screen
excludes these imports and does not explain the reported browser slowness alone.
Bulk measurements remain in `/dev/shm/507-first-batch-screen.json`; rerun the
screen to regenerate them.

The first four corrected movements passed 29 focused component/movement tests;
the queue passed two coverage/parser tests. The production build passed. Browser
source comparisons and 17-pose desktop framing checks passed for all four; 230's
initial view now exposes both linkage planes. Their family review documents retain
unresolved wheel-contact and depth/clearance assumptions.


## Second parallel batch

- **200/226:** fixed 226's incorrect input pivot and shaft interference; removed
  200's unsupported frame and improved views. Fourteen focused tests pass.
- **231/273:** corrected shaft engagement and rebuilt solid pin joints with real
  bores; removed the unsupported 273 frame. Eighteen focused tests pass.
- **255–259:** shared bored lathe profiles, improved shoulders/grooves and source
  widths, groundless/fogless presentation. Forty-seven focused tests pass.
- **Loading:** [family-selective imports](family-loading.md) reduce the main chunk
  from 26.31 MB to 0.59 MB; all 507 route comparisons and packaged network/playback
  checks pass. Large legacy gears/intermittent chunks still need internal splitting.

These are correction passes, not family completion. Keep finite contact studies
moving in one parallel lane while other lanes clear shared geometry and source
mismatches. The source-animation check must inspect whether a usable animation
actually loads: 273 has one despite its static HTML's unavailable class.


## Third parallel batch

- **207:** baked generated worm-wheel sectors replace skewed trapezoids. A
  65-pose working-mesh audit passes for both hands, and the coarser qualified
  grid reduces wheel triangles by about four times versus the first candidate.
  195's different face-wheel envelope remains separate work.
- **203/210/252:** ideal circular slots and actual pin/roller bores, corrected
  210 endcaps, and continued slots through 252's crossbar and lower web.
- **322–325:** shared bored ruler arms and pivots, bored rolling-wheel journals,
  source-facing orientation and removal of invented paper/guide decorations.
- **183–184:** remove floating markers/ground; preserve an explicitly failed
  native diagnostic with contact-disabled controls and named residual contacts.
  The inferred hidden retaining pins need a mechanically compatible sweep.

The integrated focused run passes 73 tests, including shared worm regression
coverage; the production build and four packaged desktop/mobile checks pass.
Desktop source comparisons cover
the eight substantive geometry corrections. The new finite-clearance tests
check actual rendered holes and slot boundaries; they do not certify every
solid pair. Analytical transmission laws remain in production for these families.
Classical contour extraction helps measure visible boundaries, while ideal
circles and separately inferred occlusions remain necessary for the quadrant
contact exception. Detailed evidence and limitations are linked from
[review progress](review-progress.md).


## Fourth parallel batch

- **185/418:** real slot/die engagement and connected pin lugs; eccentric rods
  join straps. Separate the rod/roller/guide planes, connect guide ends, and
  correct valve/seat tangency. Fifteen focused tests pass.
- **186–189:** bored valve levers and 189's bell-crank/hanger joints; 188's pin
  web clears its axle. Twenty-four tests pass. Finite cam/shoe intersections in
  186–187 remain measured and need a separate contact-envelope correction.
- **326–327:** open rod/bearing/roller bores, shorten crankshafts, correct rolling
  radius and guide placement, separate the crosshead, align bored cylinder and
  gland, join 326's piston rod to its shoes, and fit full stroke. Twenty-one
  focused tests pass.
- **502–505:** bored gears/journals and improved carrier assemblies; remove
  invented frames and markers. 505 gets offline rack-generated involute gears
  after its ring teeth were found entering the old planet root. The 33-pose
  mesh audit clears all four, with calculated 505 contact ratios above one.

The integrated run passes 93 focused tests, followed by the final 504/shared-gear
recheck. The production build and five packaged playback/mobile checks pass.
These passes reuse bored lathe,
finite plate, bored-link and generated-gear helpers; no new live browser physics
is needed for the retained determinate motion laws. Remaining source, contact
and axial reconstruction limits stay in the linked family reviews rather than
being silently counted as complete.


## Fifth parallel batch

- **186–187:** finite round toes, connected rear shoulders and analytically
  solved handle rocking. Tangency, finite extents, axial overlap and reaction
  torque checks pass, with a frozen-angle negative control. Operator lift and
  latch motion remain prescribed; other legacy contacts remain unresolved.
- **328/330:** shared bored journals, open rod eyes, connected/aligned piston
  assemblies, finite fork/guide clearances and full-stroke framing. 328's
  involute flanks now have a small running allowance with unchanged pitch radii.
- **332–336:** shared bored links including intermediate pin stations, extended
  pivot shafts, source-facing/full-stroke views, and matching 334 rack/sector
  involutes with a bored backing roller at the true tangent line.
- **506–507:** ratio-derived common-apex bevels, corrected tooth mounting phases,
  full-depth spur profiles and bored nested sleeves. 507 retains its actual
  25,000:1 output with a visible index and an explanation of its slow rate.

The integrated run passes 119 tests, the production build and six packaged
playback/mobile checks. Source comparisons cover all eleven movements. The
family reviews linked from [review progress](review-progress.md) distinguish
sampled finite-contact evidence from unresolved source interpretations and
passive dynamics. These families reuse analytical constraints without adding
live browser physics or manual pixel tracing.


## Sixth parallel batch

- **202/264:** integral bored worm solids and offline wheel profiles generated
  with the actual common cutter motion. Both 264 counts retain exact indexing;
  corrected nested journals and refreshed playback profiles prevent misleading
  speed. The 33-pose working-mesh audit passes with nearby working surfaces.
- **217–218:** swept-hook notch pockets remove finite release interference while
  retaining two opposing load-bearing flanks. The diagnostic now checks actual
  flanks. A restored legacy-notch negative control detects the old fault.
- **262/263/265:** real roller bores, mating screw/nut solids, connected spring
  guides clear of the cone, readable speed and source-facing views. Preserve
  ideal circumferential rolling; axial sliding and inferred returns are explicit.
- **337–341:** shared bored rods and intermediate eyes, engaged fixed pins,
  separated bearings, and a physically guided/connected 339 slider assembly.

112 focused tests, the production build and ten packaged playback/mobile checks
pass. Remaining catch-trip dynamics,
loaded worm contact, inferred cone guides and legacy linkage joints remain in
the family reviews linked from [review progress](review-progress.md). This pass
uses geometry generated offline and existing analytic constraints; no new live
browser physics or hand-traced decorative contours are needed.

## Seventh parallel batch

- **272/276:** corrected finite cam/follower contact, inset trim, bored rollers
  and a relieved rear yoke; retained existing analytic motion.
- **342–343:** shared bored joints, engaged pins, corrected chain/shoe depth,
  piston/cylinder alignment, stroke clearance and connected bearing supports.
- **344–346:** real rod passages through covers/glands, separated trunnions and
  crank layers, and a crosshead that fits between its guides.
- **412/495:** corrected involute mesh and bevel phase/depth, bored journals,
  carrier supports and source-facing views. 412 shows the engraved base gearing;
  both retain their exact ratios and use refreshed readable playback profiles.

92 focused tests, the production build and nine packaged playback/mobile checks
pass. Finite mesh audits distinguish sampled clearance from loaded dynamics;
342's continuous-chain approximation, cam preload, open engine sections and
approximate bevel flanks remain documented in the reviews linked from
[review progress](review-progress.md). The complete review remains active.


## Eighth parallel batch

- **260/266/275:** integral mating screw/nut solids, corrected 260 gear phase and
  involutes, properly seated journals, and a solid worm with matching rack faces.
  A 33-pose finite working-surface audit clears 1.45 million queries.
- **268/273/279:** bored rod eye, full-depth roller engagement, closed guides,
  open crosshead slot and connected taper liners within the journal box.
- **281/286:** a genuine recessed channel, compatible toe/lifter faces,
  aligned rod guides and a valve head that actually closes on its seat.
- **349/367:** extracted source arm silhouettes reused as bored flat plates,
  separated joint layers and a calibrated circular indicator strip. The small
  profile generator demonstrates repeatable classical CV use in production.

118 focused tests, the production build and ten packaged playback/mobile checks
pass. Shared helper regressions are included. All four family reviews linked
from [review progress](review-progress.md) distinguish validated constraints and
sampled working-solid clearance from unresolved load behavior and reconstruction
choices. The full review remains active.

## Ninth parallel batch

- **200/226:** inclined single-driver bevel construction, narrower conical tooth
  bands, engaged shafts and corrected carrier support. Reuses the existing
  involute bevel builder; saved finite-contact audit covers all six meshes.
- **348/350/354:** shared slot/plate tools provide real openings, bored joints,
  seated sliders and guides. Preserve exact ratio laws and documented reversal
  idealizations.
- **400:** finite radial and axial follower buttons, actual rendered cam-face
  support, connected bearings and feed-bar passages. Fast deterministic contact
  geometry replaces erroneous point-center placement; loaded spring/gravity
  dynamics remain unqualified.
- **403/404/405:** correct finite pins, rollers, pencil and cord routes,
  threads and depth layers. 404's bending remains prescribed. In
  [405](p130-cords.md) a fixed-length thread now determines the pencil slide.
  Its tip stays within 0.00366 of the ideal curve in the vertical direction.

These corrections reuse finite plates, bores, conical gears and solid threads;
none requires manually tracing a new decorative silhouette or adding live
browser physics. Prior finite audit hashes are refreshed only after confirming
that the changed 200/226 builders leave their other gear dependencies byte-identical.

## Tenth parallel batch

- **190/285:** closed mating square threads, open screw passages and seated
  keyed quill guides. 285's casting now meets its base; 190's small remaining
  collar/holder interference is measured rather than claimed solved.
- **401/417/419:** actual slotted/bored joints, seated spherical joints, captured
  slide and compatible band, drum and shoe layers. 401's spring is still prescribed.
  [419](p130-cords.md) uses slight inferred post flex to keep total band length
  constant and match drum payout.
- **503/504:** common-apex bevel clearance and one continuous intermediate gear
  for Ferguson's paradox, with compatible common-base-pitch output profiles.
  The 33-pose audit finds no penetration in 1,261,607 sampled surface queries.
- **408/409/410:** finite perspective guides, true compass slots/sliders and
  outward bisecting-gauge setup. 409 reuses a source-hashed CV grip contour;
  mechanical circles, straight webs and hidden connections remain analytical.
- **403 follow-up:** corrected the reversed pencil cone and replaced the nominal
  tip-height assertion with a transformed-apex and mesh-vertex check.

135 focused/regression tests, the build and eleven packaged playback/mobile
checks pass. Other clamp/epicyclic builders and shared
helpers remain byte-identical after excluding the scoped builders/imports.
Historical contact reports retain their original source snapshots; the new
503/504 report supersedes those movements' old stepped-wheel results.


## Eleventh parallel batch

- **190 follow-up:** actual finite collar-rim/cheek-edge support resolves the
  previously measured penetration, preserving the collar radius and source pose.
- **191/196/201:** offline generated mating contours, compatible involutes,
  correctly sized slot follower and bored carrier joints. The 513-pose rendered
  gear-profile audit clears all three meshes; 191's seam reset remains prescribed.
- **366/379/380:** closed threads, open bores, compatible keys and shafts,
  thrust capture, bored feed links and downward drill tips. 366's small-pinion
  mounting still differs from the source layout and remains queued.
- **421/422/423:** coaxial trunk/gland, closed curved sectors, open valve chest
  and separated bored rods. Shared finite-solid helpers retain the exact
  analytical linkage laws and improve full-cycle source-facing framing.

The new gear envelopes are generated offline rather than approximated by eye.
Ideal circles, sectors and screws remain analytical; no new decorative tracing
or live browser contact solver is needed. Full pressure/load behavior is not
claimed for the engine cutaways, and the whole 507-movement review remains active.

101 focused/regression tests, the production build and ten packaged playback/mobile
checks pass. See the family reports linked from [review progress](review-progress.md).


## Twelfth parallel batch

- **366 follow-up:** source-correct small bevel above the large wheel, matching
  spindle phase, keyed rotating hub and upper-bearing retainers. The previous
  layout mismatch is resolved.
- **282/283:** real straight/curved slots, involute rack outputs, open guides,
  seated pulley/cord and coaxial piston barrels with bedplate passages.
- **368/372:** shared conical involutes, bored shaft/sleeve/carrier interfaces;
  368 directly reuses the rack-output helper. A saved 33-pose working-solid
  audit clears all named meshes.
- **424/425/426:** finite wrist/shaft clearance, compatible chamber and sliding
  abutment profiles, and actual radial hub grooves.

The source-facing drill correction closes an existing residual while independent
families proceed. Determinate links and gears remain analytical. Steam pressure,
contact loads and return/preload forces are not inferred from geometry tests.
The complete review remains active.

104 focused/regression tests, the production build and eight packaged playback/mobile
checks pass. Family reviews are linked from [review progress](review-progress.md).


## Thirteenth parallel batch

- **221/222/223:** compatible involutes, offline swept elliptical/sector
  profiles, real guide/journal bores and explicit discontinuous handoffs.
- **369/411:** finite cord/cheek offsets, correct tire radius, pointed recording
  pencil and real journal/bevel interfaces.
- **381/382/399:** actual wedge/wood overlap, dovetails, bored stand joints and
  closed mating chain-link threads with retaining-head clearance.
- **427/428/429:** slotted rolling packings, bored rollers, compatible working
  walls and measured residual source-profile interference in 429.

Existing ideal curves and shared parts suffice for these repairs. Expensive
profile generation stays offline. No decorative manual tracing or new live
physics was needed; pressure, torque, friction and loading limitations are
explicit in the linked family reviews. 411's compact layout and 429's remaining
mating interference stay queued rather than blocking the other families.

105 focused/regression tests, the production build and eleven packaged playback/mobile
checks pass. Family reports are linked from [review progress](review-progress.md).


## Fourteenth parallel batch

- **205/208/209:** offline working-profile corrections, finite pin slots and
  actual shaft/journal interfaces using the existing analytical ratios.
- **493/494:** finite wedge faces, tongs and bored joints; the original
  animation timing is retained. The attempted 389 pawl correction remains
  outside production because its seating branch is still discontinuous.
- **430/431/432:** connected bored bearings, bounded spokes, open sluices,
  real bucket/channel geometry and reusable clipped water-cell buffers.
- **429 follow-up:** source-preserving swept relief removes the documented
  piston interference. Varying clearance remains a sealing/loaded-transmission
  limitation and is stated explicitly rather than hidden by a penetration test
  allowance.

These are geometrical corrections and prescribed explanatory motions. Contact
loads, fluid dynamics and manufacturing-level sealing are not inferred from
finite nonpenetration samples. Expensive profile cutting is performed offline.

A small 221–223 follow-up corrects bore-wall winding in their baked profiles;
prior finite/contact checks are refreshed for the changed geometry.

110 focused/regression tests, the build and twelve packaged playback/mobile
checks pass. The 389 experiment is preserved on `codex/389-finite-pawl-wip`;
it remains outside main until its finite handoff is continuous.


## Fifteenth parallel batch

- **219/224/414:** generated face-gear profiles and real through-slots/guides.
- **245/248/249:** finite bayonet clearance, mating union threads, hollow ball
  cavity and actual clamp bores using existing shared solid helpers.
- **433/434/435:** finite working vanes, connected bored supports and corrected
  central-discharge geometry. Scene-stability regression checks prevent
  per-frame geometry allocation.

These corrections retain analytical explanatory motion. Expensive tooth-profile
construction stays offline, and fluid dynamics, loads and seals are not claimed.
The separate 389 experiment improves sampled continuity but remains outside main
pending source-proportion and motion-law qualification.

92 focused/regression tests, the production build and nine packaged browser
checks pass. Family evidence and limitations are linked from
[review progress](review-progress.md). The next spatial family candidates are
386/387/468, sharing bored ladder and hollow pipe joints. Movement 490 separately
rebuilds and disposes its rope geometry on each update; retain and update its
buffers in a subsequent performance pass.

The refreshed cheap screen completed all 325 queued movements (183–507): no
nonfinite geometry/transforms, scene growth, timeouts or other threshold flags.
Only 490 creates replacement geometry during playback; the old rope geometry is
disposed, so this is allocation/upload churn rather than a demonstrated leak.
The screen is CPU/scene triage, not contact or visual qualification. Raw output
for this pass is `/dev/shm/family15-all-screen.json`.


## Sixteenth parallel batch

- **315/316/317:** real journals and weight passages; driven conical motion and
  exaggerated thermal compensation remain explicit analytical demonstrations.
- **386/387/468:** bored folding/tide-ladder joints, clear folding shells and
  open spherical pipe passages with outboard hinge pins.
- **436/437/438:** open axial discharge, pitched working buckets, hollow supply
  shaft and bent arms, correct nozzle planes and bored supports.
- **490 performance follow-up:** persistent rope buffers and a leaner inverse
  angle solve preserve the current centerline and motion. Source shaft orientation,
  relative guide placement and finite rope contacts remain mechanically unresolved.

All construction stays outside the playback loop. Source comparisons and bounded
finite-interface checks qualify the named corrections; fluid, thermal-material,
structural loading and rope friction/tension are not claimed as solved dynamics.

107 focused tests, the production build and ten packaged playback/mobile checks
pass. A fresh screen of all ten changed movements reports no nonfinite data,
scene growth or replacement geometry during playback. Detailed limits and source
comparisons are linked from [review progress](review-progress.md).


## Seventeenth parallel batch

- **318/319:** spring/curb gap, staff/collet connections, bored bearings and real
  compensation-weight passages, retaining prescribed spring and thermal laws.
- **261/489/492:** shared finite linkage joints and corrected layers; 492's eye
  now releases along its tongue end, but hook/tongue handoff remains an exception.
- **439/440/444:** finite valve contact and passages, clipped compartment water,
  bored supports and full-cycle framing; fluid and pressure timing stay prescribed.
- **490 spatial follow-up:** correct shaft orientation, source-relative layout,
  actual tiller/clamp handedness, finite grooves and fixed-length slack bows.
  Tension, friction and axial rope creep remain unvalidated.

All 96 focused tests, the production build and nine packaged playback/mobile
checks pass. The nine-movement screen finds no nonfinite data, scene growth or
replacement geometry during playback. Source views and actual
surface samples qualify the stated interfaces. See the linked family evidence
and residuals in [review progress](review-progress.md).


## Eighteenth parallel batch

- **320/321:** maintaining-power clock interfaces and opposite-handed clicks.
- **441/442/443:** finite channels, buckets and screw passages; 441 remains
  partial because its scheduled bucket trip still intersects fixed apparatus.
- **448/449:** open valve passages, yokes, packed rod bores, finite pipe walls
  and actual barrel outlet openings.
- **492 contact follow-up:** locked hook capture and a continuous clear release
  path replace the intersecting prescribed handoff; passive forces remain open.
- **439/440/444/490 timing:** explicit minimum durations survive the production
  registry's display-timing normalization.

The 441 trip now becomes a contact-lane candidate. Pumps 450/451 can reuse the
new finite-passage and bore corrections, with a separate review of their force
pump and air-chamber layouts. Shared geometry does not validate their fluid laws.


All 99 focused tests, the production build and twelve packaged playback/mobile
checks pass. A twelve-movement screen
reports no nonfinite data, scene growth or replacement playback geometry.
Detailed scope and physical limits are linked from [review progress](review-progress.md).


## Nineteenth parallel batch

- **370/393:** reuse the clock ratchet follower and bored joints; reconstruct
  the lens cup's captured ball/socket. Indexing and cup spin remain prescribed.
- **441 follow-up:** finite pin/shoe contact and clear receiver replace the
  previous geometric exception; impact and passive return remain open.
- **450/451:** reuse finite pump passages and lever joints, with a chamber-fit
  volume envelope for water and air.
- **452–454:** extend ported walls to multiple branches, connect lever/plate
  joints and separate discharge routes from moving parts.
- **430–438 timing:** preserve the reviewed 5.4–6-second periods through the
  actual production display wrapper.

The shared parts accelerate these corrections without treating visual clearance
as hydraulic or passive-force validation. Scope, source assumptions and remaining
limits are linked from [review progress](review-progress.md).

All 149 focused tests, the production build and seventeen packaged playback/mobile
checks pass. The seventeen-movement screen reports no flags. The final 453
fixed-axle follow-up received its own repeated interface, screen and packaged
checks after rebuilding.


## Twentieth parallel batch

- **455/456:** rotary-pump cam, sealing-head, bore and passage corrections;
  455's folding-vane contact remains an explicit exception.
- **457/458:** common finite buckets, bail attachment, sheave grooves and
  connected well supports, with contained volume-dependent water geometry.
- **459–461:** tangent rope paths, finite scoop joints, open gutters and
  working flap passages; prescribed fluid/selector behavior remains qualified.
- **462/463:** chain-wheel pockets baked from pin sweeps and finite weir
  interfaces; chain forces and automatic hydraulic response remain prescribed.

Source-specific scope and verification are recorded in the family reviews linked
from [review progress](review-progress.md).

The combined 113-test run and all 17 checks affected by the final scoop-water
change pass, including one new containment regression (114 distinct checks).
The production build, nine packaged playback/mobile checks and nine-model screen
pass; the final scoop change received a rebuilt bundle and repeated screen.
455 and 459 remain explicitly partial contact reconstructions.

## Twenty-first parallel batch

- **455:** finite abutment-driven folding contact, a cleared rotor pocket and
  an offline baked profile replace the previous measured contact exception.
- **464/465:** finite fountain vessels and circular-segment bowl water; bored
  balance-pump joints, split deck, ported cylinders and separate delivery paths.
- **466/467:** hydraulic press/jack working bores, linkage clearance and ram
  water envelopes, with a geometric return-screw seat in 467.
- **470–472:** shared cylinder walls and rod glands, correct striking planes,
  clear crank joints and corrected friction-disk/valve interfaces.

These are bounded geometry/contact passes. Ideal hydraulic laws, prescribed
checks, hammer trajectories and unvalidated impact/return forces remain explicit
in the linked family reviews. No live browser physics is introduced.

The focused suites pass 119 tests. The production build, eight packaged
playback/mobile checks and eight-model screen pass; the final hydraulic
port corrections were screened again.

## Twenty-second parallel batch

- **469/474:** thermal machine and steam rotor finite drive/passage interfaces.
- **473:** source-correct crossed bell suspension, finite water-sealed vessels,
  pipe and valve bores, and continuous displayed check lift.
- **475–478:** reusable ejector passages, trap seats and bored moving glands.
- **479/480:** finite gas bells/tanks, rope grooves and counterweight clearance.

Source-specific validation and residuals are linked from
[review progress](review-progress.md). This pass preserves analytical laws and
keeps unresolved passive fluid/thermal forces distinct from geometric checks.

The combined focused run passes 115 tests. The final production build and
nine-model construction/playback screen pass with no screen flags.
Nine packaged desktop/playback/mobile checks also pass (49.3 seconds).
469 still needs a toothed bevel transmission; fluid and thermal residuals remain
explicit in each family review.

## Twenty-third parallel batch

- **469:** close the known bevel exception with a common-apex toothed pair.
- **481–483:** finite gas-meter/regulator journals, passages and valve links.
- **484–486:** shared closed flights/sails and bored pivoting-sail interfaces.
- **487/488:** finite marine rotors, connected spokes and clear supports.

Both rotor families reuse the new indexed-surface thickness helper. Source
oracles inform 486/487 topology and timing where available; signed direction and
prescribed force limitations are explicitly recorded in the family reviews.

All 125 distinct focused checks pass, including the 38 affected meter checks
rerun after their final correction. The production build and nine-model screen
pass; final meter models were screened again.
Nine packaged desktop/playback/mobile checks pass in 41.1 seconds.

## Twenty-fourth parallel batch

- **491:** real capstan sockets, spindle bores and separated rope turns. The
  measured finite pawl/crown penetration remains an explicit partial result.
- **496/497:** shared shaft/bearing, fiber-guide and blower-casing corrections.
- **498/501:** shared finite mercury/glass passages and supports, with the
  barometer reservoir matching the existing constant-area hydrostatic law.
- **499/500:** involute sector/pinion interfaces, connected joints and finite
  pressure passages; prescribed elastic deformation remains qualified.

Detailed evidence and remaining limits are linked from
[review progress](review-progress.md). Analytical motion is retained where the
constraints are already determined; contact defects are not hidden by the
simpler playback implementation.

All 69 focused checks pass. The production build, seven-model screen and seven
packaged desktop/playback/mobile checks pass; the screen reports no flags.

## Twenty-fifth parallel batch

- **395/447:** actual valve channels/ports and finite ferry immersion, rudder
  and tether interfaces, with readable source-facing views.
- **406/407:** exact ideal parabola travel, a monotone inextensible arch
  template and finite guide/cord/slot interfaces.
- **445/446:** finite passages and water-envelope clearance, with continuous
  discharge tracers and correctly directed storage-rise tracers.
- **491:** the previously measured 0.08019 tip/crown penetration is closed
  geometrically. A finite leading nose seats against the reverse face; bored
  hinge geometry and a single-tooth offline envelope replace the point follower.

The 491 follow-up supersedes the geometric contact exception recorded in the
previous batch. Its gravity/drop schedule and loads remain prescribed. Fluid
and elastic force limitations for the other families remain explicit in the
reviews linked from [review progress](review-progress.md).

All 81 focused checks pass. The final production build, seven-model screen and
seven packaged desktop/playback/mobile checks pass; the screen reports no flags.
406's final separated cord legs and smooth helical wrap clear each other across
the checked cycle while retaining the exact ideal point-thread parabola law.

## Twenty-sixth parallel batch

- **250/270:** shared finite bearing interfaces, corrected spoke topology and
  pedestal proportions, real bores and source-facing views.
- **355/356:** finite gimbal/journal interfaces and clear rotor envelopes.
- **352/358/362:** actual rope/groove surfaces and smooth oblique-groove travel.
- **389:** close the previously isolated jack's finite handoff and continuity
  exception, retaining explicit prescribed preload and unloaded reset.

Detailed evidence and remaining dynamics assumptions are linked from
[review progress](review-progress.md). No family is deemed complete solely from
the construction screen or from matching a prescribed motion law.

All 96 distinct focused checks pass, including the affected 362 rerun after the
final bed-plate correction. The final production build and eight-model screen
pass; 362's final screen also has no flags. The 358 closeup follows its carriage
while retaining the full ten-turn law and complete zoomable track.
Eight packaged desktop/playback/mobile checks pass, including a final rebuilt
362 recheck after its support correction.

## Twenty-seventh parallel batch

- **274/357:** shared bored joints and actual conical bevel meshes, with finite
  shaft/hinge clearances and retained spring buffers.
- **359/374/392:** finite cord, belt, journal and slider-guide interfaces, using
  the available source animations as analytical motion references.
- **365/373:** working roller surfaces, flush markers, connected wheel geometry,
  separated loads and calibrated indicator limitations.
- **390/391:** publish bounded groove/bore/guide and active tooth corrections.
  Keep their remaining pawl, inactive rack and weight/pinion contact problems
  explicitly queued; these movements are not contact-qualified as a whole.

The linked [review progress](review-progress.md) contains family evidence and
limits. All 94 distinct focused checks pass. No expensive native solve was added
for already determined analytical motion; unresolved contact is not certified by
matching prescribed coordinates or by the construction screen.

The final production build and nine-model screen pass, with no screen flags.
All nine packaged desktop/playback/mobile checks pass in 24.7 seconds.

## Twenty-eighth parallel batch

- **244/287:** finite working friction surfaces and keyed sleeve/weight passages,
  with source-facing views and readable preserved ratios.
- **288/289:** qualify 288's finite lock/recoil path and correct both sets of
  journals. Keep 289's incompatible finite handoff explicitly queued.
- **390:** close the finite pawl/ratchet penetration with opposed bored pawls
  and continuous return. Flywheel coasting and impact remain unresolved.
- **391:** correct inactive rack withdrawal and weight clearance with coherent
  pivot/stroke/guide geometry, rather than reducing useful tooth engagement.
  Its elbow selector contact still interferes and remains queued.

See [review progress](review-progress.md) for the family evidence and explicit
limits. This pass supersedes the preceding geometric contact residuals only
where the new family review proves closure; it does not certify passive dynamics.

All 83 distinct focused checks pass, including unchanged 303 behavior and the
final shared-interface check after 391's stroke change. The production build and
six-model screen pass with no flags. All six packaged desktop/playback/mobile
checks pass in 17.1 seconds. The overall review remains active.

## Twenty-ninth parallel batch

- **289:** reconstruct compatible deadbeat lock/impulse faces and forward-raked
  teeth, retaining the working surfaces through finite handoff.
- **290/292:** correct outward pallet backing, shared shaft interfaces,
  connected spokes and framing. Keep 292's incompatible stud/pallet handoff
  queued separately from its verified structural corrections.
- **391:** replace the interfering selector with finite curved contact on a
  separate inboard lug, with correct outward spring assistance and release.
- **390:** publish a reproducible offline MuJoCo flywheel study. Its timestep
  controls disagree, so it remains experimental and does not replace playback.

The [review progress](review-progress.md) links each family's evidence and
limits. All 105 distinct focused checks, the final production build, four-model
screen and four packaged desktop/playback/mobile checks pass. The native
study's failed dynamics comparison remains an explicit exception, alongside
292's working contact and the prescribed passive dynamics of the other models.

## Thirtieth parallel batch

- **291/313:** correct finite active faces, axial lock engagement and journals;
  retain explicit return-pallet, passing-spring and withdrawal residuals.
- **293/296:** actual arbors, bores and connected supports; restore the flat
  widened lever end C. Reconstruct their incompatible working laws separately.
- **294/295:** clear hollow cylinder passages and connected raised tooth stems,
  with real journals and source-oriented views. Working lip contact is pending.
- **297:** connect the complete lantern wheel and its bored supports; record
  finite release/depth and force-direction defects in the existing schedule.

All seven are partial corrections, not completed escapement simulations. The
[review progress](review-progress.md) links measured defects and targeted next
work. All 77 focused checks, final build, seven-model screen and seven packaged
desktop/playback/mobile checks pass. Structural clearance and point-law tests
are not used to certify the remaining working contact.

## Bevel tooth completeness follow-up — 2026-10-01

007's three missing index teeth are restored as ordinary wheel-colored teeth.
The production audit checks 81 bevel wheels across 26 movements, including
merged and baked tooth geometry; no other unintended missing teeth were found.
074's half-toothed driver is intentional. This does not change the other
movements' visual/contact qualifications. See the
[completeness review](bevel-tooth-completeness-review.md).

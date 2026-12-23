# Water wheels and turbines, pass 116

GPT-6.3 Astra reviewed 430–438 on 2026-12-23. I compared each engraving
and caption with the initial view and two rotated poses in the production
browser loader. All nine original pages marked the Animated tab unavailable.
The spill timing and the amount of spray are reconstruction choices. I
repeated the comparison for the three changed wheels from the front, rear,
above and an oblique view at different phases, using one SwiftShader page.

## 430

The stationary curtain began in midair outside the rim. Each descending
bucket now pours over its own bent lower partition. After filling, the
height of the moving lip sets the retained volume, so the water can reach
the lip during discharge. The normalized torque diagnostic keeps its
prescribed load curve. The omitted dimensions and flow rates in
[Brown's plate](https://507movements.com/mm_430.html) leave the release
interval approximate. The model starts pouring near the horizontal, when
the bucket root is 14° above it, and stops 42° below it.

Each sample keeps the velocity of its lip at the instant of release plus
an outward runoff speed. Gravity carries it down to the masonry. The
intersection with the pit floor determines where each splash appears.
Three reusable meshes cover all twelve buckets. The water sheets can
overlap as they break up, and the relative amount of runoff and splash
is illustrative.

## 433

The spout's two sides were at different elevations across its width.
[The open spout](https://507movements.com/mm_433.html) now has one
continuous U section with level lips. On the wheel, the turn from the jet
to the board film used to sink into the wood by up to 0.040 model units
in a sampled pitch. The first section of the falling sheet also entered
the board by 0.034. The underside of the film now conforms to the pitched
face. The spill leaves along the board before gravity turns it downward.
Thinner sheets break into traveling droplets under the right and front
floats. The transfer of water between adjacent boards remains a timed
approximation.

## 438

The trough's local up vector had a vertical component of −0.875. Its
opening faced down. A level transverse axis now keeps the opening up.
The hopper water follows the outside, rim and bore of the rotating shaft
where it rises into the fixed funnel. Each of the four jets starts inside
its own nozzle and follows the absolute velocity of the water at release,
including the velocity of the moving nozzle. Constant rotation allows
the path to be precomputed once in runner coordinates. Traveling streaks
and dispersed drops reproduce the [engraved spray](https://507movements.com/mm_438.html).
The flume, funnel and jets remain separate display volumes. Pressure and
the split of flow through the arms are prescribed.

## Evidence and limits

The [wheel-water tests](../tests/p116-wheel-water.test.mjs) check rendered
discharge vertices against the actual boards at 49 samples per pitch on
430 and 433. They also check 430's lip proximity and pit height, 433 and
438's channel orientation and approaching water, 438's hopper vertices
against the shaft wall, all four jet paths at five poses and the spray
buffers across the playback seam. The movement tests and the three
family solids suites cover the underlying mechanisms.

The other six wheels retain their existing mechanisms and sectional
water paths. The channel cutaways on 431–432 and the guided flow through
434–437 remain illustrations. Production motion here is scripted without
MuJoCo. The checks cover the named surfaces at sampled times. They do
not establish continuous clearance for every triangle or spray particle,
hydraulic sealing, conservation of mass or a load-dependent wheel speed.

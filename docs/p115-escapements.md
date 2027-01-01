# Escapement checks · pass 115

On 2026-12-21 Codex reviewed all 31 escapements in the family list and
the two related maintaining-power mechanisms. The checks distinguish
a wheel that advances the right number of teeth from one that does so
on the right faces. In a dead-beat escapement, for instance, the wheel
must be still while the pendulum completes its swing on a lock. The tooth
then helps drive the returning pendulum before dropping to the next lock.

- [Verge, anchor, stud and detent designs](p115-early.md) cover 234, 238,
  288–292 and 298–299. See especially the corrections to 289 and 291.
- [Watch, cylinder, lantern and chronometer designs](p115-watches.md)
  cover 293–297, 300–302 and 313–314, including the new cylinder tooth
  and the fork in 296.
- [Detached and gravity escapements](p115-gravity.md) cover 308–312.
  The single three-legged wheel in 310 now makes a sixth of a turn per
  beat. The lifting pins in 310 and 311 stay close to their faces.
- The checks below cover 303–307, 320–321, 396 and 402. For these nine
  movements I checked the engravings, the opening and three later poses
  in a browser, including an oblique view. Each original page marks the
  animation unavailable. I also sampled the seven escape wheels at 6,000
  intervals per cycle and ran the individual movement and working-surface
  tests. All nine use analytical or baked kinematics without MuJoCo.

## 303 · Graham dead-beat

[Brown](https://507movements.com/mm_303.html) specifies locking arcs
concentric with C. [Goodrich, chapter VIII](https://www.gutenberg.org/files/61494/61494-h/61494-h.htm#Page_109)
describes the stationary lock and the geometry of a 30-tooth wheel with
a quarter-turn span. The wheel here already held still during each lock.
The problem came after unlocking. A timed easing curve separated the tip
from the sloping face and brought it to a second stop just before the drop.
The [previous review](p112-anchor.md) measured gaps up to 0.0274.

The [new law](../src/simulation/authored-deadbeat-escapements.js) intersects
the tooth-tip circle with the moving impulse flat. The face runs from the
lock corner at 1.7° of pendulum displacement through centre to the exit
0.9° beyond it. These are inferred angles. Each flat gives 4° of wheel
travel. The following 2° drop starts at the speed the tooth had on that
face. The two release speeds differ slightly because C lies off centre.
The wheel stays still on each circular face and turns 12° per complete
oscillation. Impact arrests it at the new lock.

The [generator](../scripts/generate-graham-303-anchor.mjs) uses square
working edges, a forward tooth rake and straight relief cuts to clear
the neighbouring teeth. The 12,000-interval sweep left at least 0.00113
after allowing for travel between samples. [Rendered-solid tests](../tests/graham-303-working-solids.test.mjs)
cover 97 poses, 2,001 poses for active-tip proximity and
the sign of the reaction moment on each flat. The active tip stays within
0.002 of the plate. Each flat can drive the pendulum through centre.
Advancing the locked wheel two degrees still enters the solid on both
sides. I rechecked the opening, both impulses and the back of the model.
The round eye was superseded by the [pass 128 crown](p128-late.md). Swing, drop acceleration and the
small running allowance are prescribed. Friction and impact loads are open.

## 304–307 · pins and three-legged wheels

[Goodrich, figs. 39–40](https://www.gutenberg.org/files/61494/61494-h/61494-h.htm#Page_136)
and [Beckett, pp. 68–72, figs. 15–18](https://www.gutenberg.org/files/17576/17576-pdf.pdf#page=84)
distinguish the pin wheel, the single eccentric pin, and the three-legged
forms. The separate functions of the longer teeth and the inner pins are
particularly important in 307.

| Plate | Observed sequence | Remaining approximation |
| --- | --- | --- |
| [304](https://507movements.com/mm_304.html) | A pin acts first on the outer and then the inner pallet. The next pin takes over. The wheel advances 12° per cycle without recoil. | Half-pitch spacing is closer than drawn. The two short lifts account for about 2.1° together. Most travel is free drop. |
| [305](https://507movements.com/mm_305.html) | One pin travels 180° per beat, giving impulse on the upright sides of the opening and resting on the horizontal sides. | The corner transitions, swing and drop are reconstructed. |
| [306](https://507movements.com/mm_306.html) | The upper and lower steps exchange the drive every 60°. A small backward movement at the half-dead rests agrees with Beckett's description. | Escape angle about 0.68° and a prescribed pendulum. |
| [307](https://507movements.com/mm_307.html) | The long teeth rest on D and E without recoil. The shorter pins drive B and A in turn. Two beats advance 120°. | Equal leg spacing and inferred relief. Working contact is close to zero clearance. |

The current [pin checks](../tests/pin-escapement-working-solids.test.mjs)
and [rest checks](../tests/three-leg-dead-rest.test.mjs) cover the replacement
parts. The earlier rejected plate sweeps describe older geometries. I left
all four mechanisms unchanged.

## 320–321 · maintaining power

[320](https://507movements.com/mm_320.html) and
[321](https://507movements.com/mm_321.html) keep the going train moving
during winding. In 320 the ratchet pulley runs under its click as the main
weight rises. The single chain keeps its length and transmits the small
settling motion back to both weights. In 321 the frame click holds the
large ratchet and the preloaded spring continues to turn G while the
barrel reverses. The [click and interface checks](../tests/maintaining-clock-interfaces.test.mjs)
passed with the existing geometry. Spring seats and rope wraps are intended.
Neither model proves that the available torque is sufficient under load.

## 396 · Reed hybrid

[Reed’s patent, US 31,999, figs. 1–4](https://patents.google.com/patent/US31999A/en)
assigns two different functions to the anchor pallets. On one swing g
locks and gives impulse through the lever. On the other, f holds and
releases without driving the lever. The released wheel drives the
balance directly at j. In the previous model the back edge of f let
the wheel advance about 3.3° during withdrawal and exerted a substantial
moment on the lever.

The [detent](../src/simulation/reed-396-contact.js) now has 11° of
relief behind its locking arc. It holds for 7.77° of lever travel.
These inferred dimensions let the released tooth clear f and overtake
j while j is rising. The same outline drives the offline search and
the visible one-piece anchor. The [playback](../src/simulation/reed-396-working-parts.js)
now counts the interval between losing and regaining contact as free
drop, including the interval immediately before landing.

I inspected the revised model at the opening, on both impulses and
obliquely. The [working-part checks](../tests/reed-396-working-parts.test.mjs)
verify the sequence g → drop → f → drop → j → drop → g, with one tooth
per cycle. During the continuous f hold, the wheel changed by less than
0.000001° across the stored samples. The reaction moment about c for unit
normal force was below 0.0003 in magnitude during withdrawal. Small chord
and interpolation errors remain. Between stored poses the worst sampled
signed gap was −1.63 × 10⁻⁸ or better. The roller pin cleared the fork
by 0.008 at minimum in the scoped check, superseding the old prong
overlap report. The fork follows a prescribed slot constraint. The tests
qualify the geometry of the impulses, without solving loaded contacts,
spring forces or the balance period.

## 402 · Guernsey

[Brown](https://507movements.com/mm_402.html) specifies two opposing
balances. The inside and outside teeth of B drive separate pinions in
opposite directions, with the balance rims in different planes. The
[working-solid tests](../tests/guernsey-working-solids.test.mjs) check both
pinion meshes, the pallets and the one-tooth advance. The wheel recoils
and advances a net 30° clockwise per complete period. No change was needed.
The earlier white index implicated in the old overlap report is absent.
The oscillation is prescribed. Opposite rotation alone cannot establish
the claimed immunity to shocks.

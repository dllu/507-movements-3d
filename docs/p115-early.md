# Escapement review, pass 115

Codex reviewed 234, 238, 288–292 and 298–299 on 2026-12-21. I compared each
engraving with the opening view, a later front view and an oblique phase in
the browser. I repeated the comparison for 238, 289 and 291 after editing,
including the release and reset in 291. All nine original pages mark their
animation unavailable. The comparisons use the engravings and captions.

## Corrections

- [238](https://507movements.com/mm_238.html) shows **six** points on D.
  The wheel and its baked contact search already use six. Corrected the
  catalogue title, identifier and source note. The 14° swing of the
  single carrier and alternate seating of B and C are unchanged.
- In [289](https://507movements.com/mm_289.html) a full oscillation still
  advanced one tooth, but the wheel backed up by 0.021 pitch in total
  and nearly 94% of its net advance came from free drop. The two impulse
  faces sloped the wrong way. I constructed their four corners by placing
  the advancing tooth tip in the moving anchor frame at each end of lift.
  The 32 teeth now have 7° forward rake to clear the right locking face.
  The lock points are 15½ teeth apart. Each beat uses about 0.4 pitch of
  impulse and 0.1 of drop, following the construction in
  [Horological Times, July 2010, pp. 14–17](https://www.awci.com/wp-content/uploads/ht/July2010.pdf#page=14).
  The ±1.05° swing and 1.26° total lift are inferred to suit Brown's
  centre distance. Contact search still determines the motion. During
  lock the two arcs have constant radius about a. To remove the small
  variation from the 64 chords per arc, the most restrictive contact is
  used within 0.00001 pitch of either lock. Both beats now have exact
  stationary intervals, forward impulse and drop, and equal half-pitch
  advances. No sampled reverse motion remains.
- In [291](https://507movements.com/mm_291.html) the stop d previously
  returned late. A tooth landed against the roller rim, then d knocked
  the wheel back 0.027 pitch in one step. With the stud phased 51.25°
  ahead of the notch and the spring return shortened to 1.6% of a cycle,
  the tooth enters the notch and d returns before the impulse ends.
  This matches the [detent sequence described by Horopedia](https://horopedia.org/detent-escapement/).
  The opposite swing bends the passing spring without releasing the wheel.
  A small draw of 0.0042 pitch remains as the lock is lifted. The return
  time, phase, spring bending and drop acceleration are inferred.

## Other checks

- [234](https://507movements.com/mm_234.html) and
  [299](https://507movements.com/mm_299.html) each alternate opposite
  pallets on an odd-tooth crown, consistent with the
  [verge action](https://www.timewornwatches.co.uk/movements/verge-escapement/).
  234 illustrates the spindle driving the wheel as Brown describes.
  299 includes recoil before the foliot reversals.
- [288](https://507movements.com/mm_288.html) has the required recoil
  at both ends of swing. [290](https://507movements.com/mm_290.html)
  advances one tooth past two rectangular lugs, mostly by free drop.
  [292](https://507movements.com/mm_292.html) transfers between the
  front and rear stud rows and advances one stud pair per oscillation.
  The faceted locking arcs in 292 give about 0.00017 pitch of cumulative
  reverse variation in the 1,600-step solution.
- [298](https://507movements.com/mm_298.html) advances one saw tooth per
  period, alternating the two wire loops. The crown and pinion give the
  balance 2.5 times the shaft travel. The helix and small release gap are
  inferred. These are contact and sequencing checks of prescribed motion.

## Evidence and limits

The [beat tests](../tests/early-escapement-beats.test.mjs) check both
sides of 288 and 289, including proximity of actual tips to the active
pallet, and the impulse and silent swing of 291. A separate 3,201-pose
polygon sweep of the visible outlines, including midpoints between solver
samples, found maximum interpolated overlap areas of 1.89 × 10⁻⁹ square
model units for 289's wheel and anchor and 5.43 × 10⁻⁹ for 291's wheel and
roller. At this resolution 291 had no tooth/stop or stud/spring overlap.
These tiny interpolation residuals remain. Other interfaces retain the
scope of their earlier reviews.

All 61 tests in the following files passed with one test worker.

```sh
node --test --test-concurrency=1 tests/{catalog,early-escapement-beats,plate-escapements,movement-234,movement-238,movement-298,movement-299,verge-crown-working-solids}.test.mjs
```

None of these nine production routes uses MuJoCo. The prescribed oscillators
and geometric contact solutions demonstrate the sequence. They do not
establish passive running, impact forces, friction or accuracy as clocks.

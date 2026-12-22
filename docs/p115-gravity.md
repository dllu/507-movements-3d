# Pendulum escapements 308–312

Codex reviewed all five engravings on 2026-12-21 beside browser renders at
the opening and at 0.386, 0.57 and 0.876 of the cycle, including oblique
and reverse views. I repeated those views after correcting 310 and 311.
The original pages for [308](https://507movements.com/mm_308.html),
[309](https://507movements.com/mm_309.html), [310](https://507movements.com/mm_310.html),
[311](https://507movements.com/mm_311.html) and [312](https://507movements.com/mm_312.html)
all mark animation unavailable. All five use prescribed or analytical
playback. None runs MuJoCo in production.

## Two corrections

**310.** The old wheel moved 120° per beat. At lock that put one of its
three identical legs at *each* stop, so the cut needed to clear the
falling arm also removed its locking surface. Brown puts D and E near
opposite ends of a slightly tilted diameter. A leg at D has neighbours
120° away, so the next leg reaches E after 180° − 120° = 60°. The other
60° of the pitch brings the following leg to D. The corrected wheel
turns once in six beats, with one wheel and one set of three pins.

[Horological Times, May 1979, pp. 40–41](https://www.awci.com/wp-content/uploads/ht/1979/1979-05-web.pdf#page=42)
contrasts 120° and 60°. The old model treated 120° as a single release.
[Beckett, pp. 85–90](https://www.gutenberg.org/files/17576/17576-pdf.pdf#page=101)
omits details of his early single design but gives 60° per beat for
three legs and explains why a single wheel needs nearly upright arms.
[Benson's plate 51](https://www.gutenberg.org/files/45883/45883-h/45883-h.htm)
shows the single layout. A [separate contact simulation of Brown's 310](https://507simulations.com/movement/310/)
also reports one sixth of a turn per beat.

**311.** The previous pin lost the lifting face late in the step, leaving
a gap of 0.059. At rest the supporting and approaching pins now line up
vertically and the third is level with the arbor, following
[Beckett, p. 90 and fig. 24](https://www.gutenberg.org/files/17576/17576-pdf.pdf#page=106).
D still locks the front wheel and E the rear. The wheels remain staggered
by 60°. The inferred pickup angle is now 0.85° to suit the pin travel.

In both mechanisms the lower pin carries the right arm outward, then
the upper pin carries the left. The arm angle is solved against a plane
through the endpoint positions of the pin centre in the arm frame. The
baked cut allows clearance for the pin radius. In 310 the inferred
0.24 orbit and 15° lead fit the hub and keep the pins on their faces.

## Other mechanisms

- **308.** Also inspected phases 0.04, 0.14, 0.32 and 0.70. C lifts Q
  for the leftward impulse and yields on return. The wheel advances one
  tooth per full cycle. [Beckett's single-beat example, p. 75](https://www.gutenberg.org/files/17576/17576-pdf.pdf#page=91)
  confirms that sequence with a different wheel. The pallet offset,
  release creep and translated pendulum of [pass 112](p112-geometry-review.md)
  remain.
- **309 and 312.** [Lockyer, figs. 94 and 95](https://www.gutenberg.org/files/53172/53172-h/53172-h.htm#Page_200)
  distinguishes Mudge's direct tooth lift from Bloxam's separate lifting
  wheel. The models alternate weighted arms and advance clockwise by 6°
  and 20° per beat respectively. In 309 the pendulum remains implicit
  as drawn. In 312 the inner teeth and outer T-heads remain simplified.

## Verification and limits

The [working-solid tests](../tests/gravity-escapement-working-solids.test.mjs)
now check each lift in 310 and 311 at 101 poses against the actual pin
centre and baked outline. A separate 801-pose cycle sample measured
0.0054–0.0065 pin clearance across the two mechanisms. The rounded tips,
including their bevels, sit about 0.003–0.006 from the settled stops.
Clearance grows to 0.036 during withdrawal. Advancing the leg with the
arm held enters the intended stop within 2° in the sampled lock poses.
The 257-pose body screen with 0.01 spacing found no penetrating pairs
or open meshes in 310 or 311. This supersedes the previous 311 pin
graze within that scope.

Retain sampled clearance status, earlier appearance qualifications and the
owner's acceptance of the arm and rod depths. These checks do not establish
continuous clearance, self-starting, impulse energy, tripping resistance or
fly slip. The clock train, pendulum and fly timing remain prescribed.

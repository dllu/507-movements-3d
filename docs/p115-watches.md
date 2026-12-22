# Watch escapements and related clocks, pass 115

GPT-6.3 Astra reviewed 293–297, 300–302 and 313–314 on 2026-12-21.
I compared each engraving to the opening, a second phase and an oblique
view in the production browser loader. I repeated this after the changes
to 294–296. All ten original pages mark the Animated tab unavailable.
The timing therefore comes from the models. The [pass 61 rebuild](p61-horology-a-review.md)
superseded the earlier offline contact tables for 293–296. Those older
clearance numbers do not qualify today's models.

## Two corrections

A wheel can advance just one pitch and still miss its intended impulse.
I measured how much advance occurs while each moving face actually
meets a tooth. The [new tests](../tests/watch-pallet-impulse.test.mjs)
check the solved contact outlines and the pin against the rendered fork.

- [294](https://507movements.com/mm_294.html) shows the cylinder alone
  and [295](https://507movements.com/mm_295.html) shows the same action
  in plan. The old point ran farther out than the heel. About 94% of the
  advance was free drop. Following [Keystone, figures 129–131](https://www.gutenberg.org/files/17021/17021-h/17021-h.htm),
  the smaller point circle now sets the radius of the curved lift face.
  The bore admits the chord. The same tooth now slides on both lips
  in opposite swings, following them through about 0.47 and 0.41 pitch.
  The 196° wall, ±60° swing and running allowance are inferred. The plan
  shows successive positions of one cylinder.
- [296](https://507movements.com/mm_296.html) used to follow a pallet
  for only 0.01 pitch in a complete cycle. Turning the two ends 3°
  in opposite senses about B and adjusting the constant train acceleration
  restores alternating lift, about 0.25 pitch at the left pallet and 0.24
  at the right. The wheel still drops about 0.54 pitch and recoils 0.045.
  The roller pin tracks the straight slot and then its corner to the
  tangent point before parting. The former slot left the pin visibly
  loose. At 2,049 poses its running clearance exceeds 0.00049 model units
  and stays below 0.00051 during lever travel. The banks are prescribed.

The plate solver uses 1,600 steps per cycle. The existing plate tests
sample overlap of the working outlines at 97 poses and the whole lever
and wheel at 49 poses. The angular shares above describe geometry,
without establishing force, efficiency or passive timekeeping.

## Other sequences checked

- [293](https://507movements.com/mm_293.html) has one main impulse from
  the crown pins per cycle and smaller action at the notch, consistent
  with the [Antiquarian Horological Society's duplex account](https://ahs.contentfiles.net/media/documents/Petrucci_on_duplex_escapement_wm6.pdf#page=2).
  The display slows the balance through impulse.
- [297](https://507movements.com/mm_297.html) alternates the bars on
  eight pins. The imposed arm, shifted B and projected offline MuJoCo
  trajectory retain the [earlier limits](lantern-297-finite-contact-review.md).
- [300](https://507movements.com/mm_300.html) and [301](https://507movements.com/mm_301.html)
  share the same half-pitch offset and alternate on one D pallet.
  [302](https://507movements.com/mm_302.html) alternates the verge
  pallets with recoil. Brown's narrower pallet angle remains.
- [313](https://507movements.com/mm_313.html) unlocks on the acting
  swing, delivers the sole impulse at P and yields at the gold spring
  on return, as described in [Keystone, figures 141–144](https://www.gutenberg.org/files/17021/17021-h/17021-h.htm).
  The discharging jewel meets the spring earlier than the nominal
  unlocking schedule. The native spring study remains validation only.
  [314](https://507movements.com/mm_314.html) banks the fork and locks
  on A and B, with direct impulse at the shortened C.

The focused suites passed for each movement, including the lantern,
double-wheel, verge and chronometer working solids. Only 297 uses a
MuJoCo-derived production path in this group. The other oscillators
are prescribed. Tests cover selected pairs and phases.

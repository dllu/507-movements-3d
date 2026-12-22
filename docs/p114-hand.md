# Hand grips in 012, 014–022, 377 and 420

Codex reviewed the production models on 2026-12-21. I compared the opening
view of each movement with its engraving and inspected the fingers from
both sides in the browser. The nine tackle hands are below the opening
frame, so those checks included moving the camera down the effort rope.
The current models of 013 and 247 do not use the hand.

## What changed

- In [012](../public/engravings/mm_012.png) the thumb crosses the top of
  the curled fingers. The taut rope approaches diagonally and the end
  below the hand is nearly vertical. I checked the outline in crop
  `0,263,105,147` with `scripts/extract-engraving-contours.py` and used
  the ink breaks to guide the finger spacing. The palm, knuckles, thumb
  and tapering forearm now share one surface. The cuff has a turned edge
  and gathers where it meets the darker sleeve. I checked both stroke
  extremes and the opening pose. A 24° turn in the rope brings it into
  the grip. Five degrees of wrist flex each way moves the forearm and
  cuff together while the fingers stay fixed relative to the rope.
- The [original 012 animation](https://507movements.com/mm_012.html)
  omits the hand and shows a pierced wheel. The engraving supplies the
  hand pose and plain sheave. The bend, skin colour, sleeve folds and
  wrist motion are inferred. The [earlier pulley comparison](p112-pulleys.md)
  records the sheave and carrier motion in 015–022 and the absence of
  animation for 014. The effort hands in 014–022 remain outside Brown's
  crop. Their loose ends now turn downward clear of the sleeves even on
  the sloping falls of 014 and 017.
- In [377](../public/engravings/mm_377.png) the rail requires a wider
  curl at each finger joint. Both hands use a separate grip shaped
  around that diameter. They stay in place through the walker's stride.
  The [prior review](p113-walker.md) covers the stance and gait.
- In [420](../public/engravings/mm_420.png) the hand is an existing
  extension of the plate's short cord. The end of the moving cord now
  meets the loose section at the top of the grip. The hand retains its
  prescribed pull and release. There is no original 2D motion reference
  for 377 or 420.

[Blender source](../scripts/blender/figures.py) sweeps elliptical sections
along the digits, blends the skin and cuts the opening for the rope or
rail. The mesh carries shading for the creases and nail beds. The
[viewer](../src/simulation/hauling-hand.js) fits the opening to each rope
and bends the wrist below the palm. The two grips have 12,892 and 12,488
triangles respectively. No other baked figure part changed.

## Scope of the checks

The [hand tests](../tests/hauling-hand.test.mjs) check the decoded grip
meshes and cuff for one connected component, paired edges, finite vertex
data and nonzero triangle areas. They also check the return of the wrist
and cuff after a cycle and the fixed palm at each stroke extreme.

At nine poses per pulley movement and 41 in 420, the mean centres of
the three rendered strand caps on either side of the join agreed within
0.000001 model units. Vertices of the loaded and loose sections stayed
outside the closed skin and cloth surfaces. At each pose the closest
sampled skin gap was positive and below 0.02. The [walker tests](../tests/movement-377.test.mjs)
check the hands, sleeves and torso against the rail cylinder at 101
poses and require clearance below 0.005 at the closest point.

These are sampled vertex checks. They do not rule out every possible
triangle crossing between samples. The sleeve intentionally covers
the end of the forearm. The two sections of rope have independent
strand phases at the join. The fingers hold a prescribed pose without
squeeze or slip, and the loose end does not swing independently. Motion
is scripted throughout these movements with no production MuJoCo.
Earlier limitations still apply, including the intentional spring seat
in [420](w4d-401-507-review.md).

# 376 · Horse inside the treadwheel

Codex compared the [engraving](../public/engravings/mm_376.png) with the
opening view, oblique views from both sides, close-ups of the head and
hindquarters and four phases with the cage hidden. The [source page](https://507movements.com/mm_376.html)
provides a description without an animation. The walk, colour and the parts
hidden by the lattice are interpretations.

## Shape and opening view

The visible contours place the poll between two bars, the nose just above
the rising crossbar and the rump below the axle. The previous opening
angle put a bar across the ears. Setting the lattice to 24.5° counterclockwise
puts the face in the opening. The body retains the roughly 24° climb.

The [Blender source](../scripts/blender/figures.py) builds the chest, barrel,
croup, arched neck, jowl, muzzle and pricked ears as one smooth body with
the mane and forelock in a second material. The tail follows the S-shaped
outline with a tapered brush. Only the horse body and tail changed in
the shared packed asset. Blender reported zero non-manifold edges on
both. The [figure](../src/simulation/horse-figure.js) shades the bay coat,
blaze, muzzle and legs by vertex. Small paired eyes and nostrils move with
the head. The pose deforms the withers, shoulders and haunches and delays
the swing of the tail toward the tip. Limb roots and the tail join inside
the body. The coat and mane are stylized, and the lattice still obscures
parts of the animal as the wheel turns.

## Motion

The previous diagonal leg swings moved independently of the boards. A
vertical correction placed the lowest hoof near the circle inside the
treads. In the [four-beat walk](../src/simulation/horse-walk.js) each hind
hoof now lands a quarter stride before the forehoof on the same side.
For 58% of a stride the sole rides a fixed point on a particular board.
Two or three hooves support the horse at any time. In swing a quintic
interpolation recovers two tread pitches, with toe rotation and a smooth
arch for clearance. The landing matches the next board's velocity.

The body shifts laterally, rises and pitches. From the sliding elbow or
stifle to the moving hoof, inverse kinematics solves the forearm or gaskin,
the cannon and the sloping pastern. The carpus and hock fold in opposite
directions. Two circular bends carry each continuous leg mesh through the
joints without deforming the sole. All four legs are posed directly from
wheel phase, so the walk also plays in reverse. One turn contains eight
strides. The existing mean torque and speed model is unchanged.

## Verification and limits

- [Movement checks](../tests/movement-376.test.mjs) sample 801 poses over
  one full revolution. They transform every planted hoof perimeter vertex
  into the actual board frame and check the footprint, clearance and slip.
  Each foot uses eight boards. The stance gap is 0.0015 in model units
  with less than 0.000002 drift. The tests also check joint rates, support
  order, speed continuity at lift-off and landing and loop closure.
- The same sweep checks the leg, body and tail vertices against the tread
  face planes and the inside of the flanges. An early tail clipped a board.
  A separate 801-pose sweep over two strides measured a maximum radius of
  1.560 for the revised brush, inside the 1.6575 tread faces.
  [Shared solid checks](../tests/treadwheel-working-solids.test.mjs)
  cover the axle and cage connections.
- These samples do not prove continuous clearance for every surface pair.
  The joints and muscle motion are prescribed. There is no production
  MuJoCo simulation of balance, ground reaction, traction or hoof loads.

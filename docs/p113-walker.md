# 377 · Walker on the external treadmill

Codex reviewed the [engraving](../public/engravings/mm_377.png), its extracted
figure contour and the rendered model at the opening pose, from both sides,
from behind, in close-up and across eight samples of the stride. The
[source page](https://507movements.com/mm_377.html) has no reference
animation. The stride, grip and clothing detail are interpretations.
The [previous station study](p101-u5-review.md) explains the largest
remaining difference from Brown. The walker works higher up the wheel
so his raised knee can clear the next tread while his torso stays upright.

## Figure

The old figure had a narrow cylindrical waist and a long crossbar between
the hips. The new smock follows the broad shoulders, curved back, waist
and loose hem of the engraving. Each sleeve has a rounded shoulder,
a smooth elbow bend and a turned cuff. The head has a continuous face
and neck under a banded cloth cap. A shaped trouser seat joins two
closer-set, tapered legs. Their stripes follow the bending fabric.
The hands, legs and shoes reuse the baked meshes. The smock, head,
cap and sleeves use closed sections in [treadmill-walker.js](../src/simulation/treadmill-walker.js).
The garment joins, cuff to wrist and trouser to shoe overlaps are intentional.
The face and folds remain stylized.

## Stepping and grip

The 14 boards, 35° tread setting, rail and mean station stay in place.
Advancing the opening pose by one tread puts the bent knee on the visible
side of the walker in the original camera view.
For 52% of each stride a shoe rides one board. During recovery the ankle
and sole pitch blend between the two moving board frames two pitches apart.
A cubic Bézier offset clears the edge of the intermediate tread. Its weight
is `64 t³ (1−t)³` during swing, so position, velocity and acceleration
match the boards at departure and arrival. The control points were fitted
offline to limit angular acceleration and clear the tread edges with the
finite shoe. The [gait code](../src/simulation/treadmill-gait.js) evaluates
the curves and joint rates analytically.

The pelvis travels toward the loaded foot, rises over it, then settles as
the other foot takes weight. Each leg solves in the plane through the moving
hip and its ankle. Inverting the full chain before applying the sole angle
keeps each shoe square to the board and in its own lane. The shoulders
counter-rotate, the head follows with a small delayed nod and both elbows
solve from the shoulder to the fixed wrist. The sleeve mesh updates in place.

For comparison, 10,001 evenly spaced samples of one stride gave these
measurements in model units and authored time.

| Measure | Previous | Revised |
| --- | ---: | ---: |
| Peak ankle height above touchdown | 0.521 | 0.216 |
| Knee flexion range | 5.6–149.1° | 14.8–118.3° |
| Peak knee speed | 20.63 rad/s | 15.03 rad/s |
| Mean planted thigh angle from vertical | 46.0° | 43.2° |
| Knee flexion at lift-off | 19.1° | 23.0° |

## Verification and limits

- [Movement checks](../tests/movement-377.test.mjs) cover timing, analytic
  derivatives, alternating steps, actual hip alignment at lift-off, lateral
  weight transfer, stationary hands, constant arm lengths and periodic pose.
  A 101-pose vertex sweep also checks the jacket, sleeves and fists against
  the handrail cylinder.
- [Solid checks](../tests/treadmill-gait-solids.test.mjs) cover the shoes
  against all boards at 1,401 poses with 1,458 planted-foot checks and a
  minimum separating gap of 0.00050. They also sample trouser vertices
  against the boards, jacket and rail, check shoe clearance from the jacket
  and rail and verify the continuous legs reach the shoes.
- These are sampled checks. They do not establish continuous collision
  freedom or cover every garment interface. The rail grip has a small
  running clearance. The climb uses prescribed kinematics without MuJoCo.
  Mean weight torque and steady power retain their earlier idealization.
  Passive balance, joint loads, friction and contact forces remain unverified.

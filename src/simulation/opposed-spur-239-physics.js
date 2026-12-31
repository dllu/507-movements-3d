import { createMujocoSimulation } from './mujoco/simulation.js';
import { spurStopProfile239 } from './opposed-spur-239-profile.js';

// Contact study and bake only. Three independent hinges, no lock joint
// or imposed gear position. Each hand-operated stop has a damped drive.
export function createSpurStopPhysics(mujoco, { timestep = 0.000125 } = {}) {
  const g = spurStopProfile239(), assets = [];
  function prism(name, points, depth) {
    const xyz = [-depth / 2, depth / 2].flatMap(z => points.flatMap(p => [p.x, p.y, z]));
    assets.push(`<mesh name="${name}" vertex="${xyz.join(' ')}"/>`);
    return name;
  }
  // One convex prism per tooth. Subdivide each nose between corresponding
  // sections so the hull never bridges the concavities on the two flanks.
  const tooth = prism('tooth', g.tooth, g.gearDepth);
  const teeth = Array.from({length: g.toothCount}, (_, i) =>
    `<geom type="mesh" mesh="${tooth}" euler="0 0 ${g.gearMountPhase + i * g.toothPitch}" contype="1" conaffinity="2"/>`);
  const sides = ['left', 'right'];
  const bodies = sides.map(side => {
    const {pivot, sections, upper, lower} = g.designs[side];
    const cap = [upper.at(-1), lower[0]];
    const rows = [...sections, side === 'left' ? cap : cap.reverse()];
    const parts = rows.slice(1).map((row,i) => {
      const points = [...rows[i], ...row].map(p => p.clone().sub(pivot));
      const name = prism(side + i, points, g.stopDepth);
      return `<geom type="mesh" mesh="${name}" contype="2" conaffinity="1"/>`;
    });
    return `<body name="${side}" pos="${pivot.x} ${pivot.y} 0">
      <joint name="${side}" damping="85"/>
      <inertial pos="0 0 0" mass=".1" diaginertia=".22 .22 .35"/>
      ${parts.join('')}
    </body>`;
  });
  // Effective polar inertias about the three fixed axes, in model units.
  // Frictionless contacts with a small allowance for the discrete step.
  const xml = `<mujoco model="239 opposing spur stops">
    <compiler angle="radian" inertiafromgeom="false"/>
    <option timestep="${timestep}" gravity="0 0 0" solver="Newton" iterations="60" tolerance="1e-10" integrator="implicitfast">
      <flag multiccd="disable" diagexact="enable"/>
    </option>
    <default><geom condim="1" solref="${2 * timestep} 1" solimp=".99 .999 .001" margin=".00045"/></default>
    <asset>${assets.join('')}</asset>
    <worldbody>
      <body name="gear">
        <joint name="gear" damping="12"/>
        <inertial pos="0 0 0" mass="1" diaginertia="1.5 1.5 2.8"/>
        <geom type="cylinder" size="${g.gearRootRadius} ${g.gearDepth/2}" contype="1" conaffinity="2"/>
        ${teeth.join('')}
      </body>
      ${bodies.join('')}
    </worldbody>
  </mujoco>`;
  const smooth = u => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);
  return createMujocoSimulation(mujoco, {xml,
    initialize({data}) {
      data.qpos.set([0, g.stops.left.lift, g.stops.right.lift]);
    },
    beforeStep({data, time}) {
      // Evaluate on the integer clock so direction changes occur on the same tick each cycle.
      const phase = Math.round(time / timestep) * timestep % 6;
      const t = phase % 3, clockwise = phase < 3;
      // Maintain the input torque during capture, then unload to withdraw
      // the stops. The drag on the shaft limits its free running speed.
      const torque = 1.24 * 12 * (clockwise ? -1 : 1);
      data.qfrc_applied[0] = torque * (1 - 0.90 * smooth((t - 1.64) / 0.16))
        * (1 - smooth((t - 2.26) / 0.16));
      for (const [i, side] of sides.entries()) {
        const first = (side === 'right') === clockwise;
        const start = first ? (clockwise ? 1.11 : 1.21) : 1.65;
        const duration = first && !clockwise ? 0.19 : 0.35;
        const release = side === 'right' ? 2.49 : 2.39;
        const seated = smooth((t - start) / duration) - smooth((t - release) / 0.32);
        const target = g.stops[side].lift * (1 - 1.017 * seated);
        data.qfrc_applied[i + 1] = 4500 * (target - data.qpos[i + 1]);
      }
    },
  });
}

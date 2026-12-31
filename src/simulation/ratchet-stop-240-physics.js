import { createMujocoSimulation } from './mujoco/simulation.js';
import { convexPlateCells } from './mujoco/convex-plate.js';
import { rigidFamilyInertia } from './mujoco/mass.js';
import { cam240, wheel240 } from './ratchet-stop-240-contact.js';

const xyz = a => a.join(' ');

// Offline only. Four free hinges, with the wheel allowed to contact all
// three stops. One drawing unit represents 0.25 m. Frictionless contacts,
// pivot damping, mass scale and the loaded shaft inertia are estimates.
export function makeRatchet240Physics(engine, data, timestep = .0000625) {
  const {localProfilePoints: profile, stopDefinitions: stops, toothPitch: pitch} = data.geometry;
  const assets = [];
  function prism(name, points, depth, mask) {
    const vertices = [-depth/2, depth/2].flatMap(z => points.flatMap(([x,y]) => [x,y,z]));
    assets.push(`<mesh name="${name}" vertex="${xyz(vertices)}"/>`);
    return `<geom type="mesh" mesh="${name}" contype="${mask}" conaffinity="${3-mask}"/>`;
  }
  const roots = profile.filter((_,i) => i%3 === 0);
  const wheel = [prism('disk', roots.map(v => v.toArray()), wheel240.depth, 1)];
  for (let i = 0; i < profile.length; i += 3) {
    const points = [0,1,2,3].map(k => profile[(i+k)%profile.length].toArray());
    wheel.push(prism('tooth'+i, points, wheel240.depth, 1));
  }
  const bodies = stops.map(({index,style,pivot}) => {
    const {mesh} = data.workingParts.stops[index];
    const {centroid, volume, inertia} = rigidFamilyInertia({mesh}, {mesh:style}, style);
    const {cells, low, high} = convexPlateCells(mesh.geometry);
    const pieces = cells.map((cell,j) => prism(style+j, cell, high-low, 2));
    return `<body name="${style}" pos="${pivot.x} ${pivot.y} 0">
      <joint name="${style}" damping="${[.21,.24,.17][index]}"/>
      <inertial pos="${xyz(centroid)}" mass="${volume/3}" fullinertia="${xyz(inertia.map(x => x/3))}"/>
      ${pieces.join('')}
    </body>`;
  });
  const xml = `<mujoco model="240">
    <compiler angle="radian" inertiafromgeom="false"/>
    <option timestep="${timestep}" gravity="0 -39.24 0" solver="Newton" iterations="60" tolerance="1e-10" integrator="implicitfast">
      <flag multiccd="disable" diagexact="enable"/>
    </option>
    <default><geom condim="1" solref=".00025 1" solimp=".99 .999 .001" margin=".0004"/></default>
    <asset>${assets.join('')}</asset>
    <worldbody>
      <body name="wheel">
        <joint name="wheel" damping="1"/>
        <inertial pos="0 0 0" mass="1" diaginertia=".82 .82 1.62"/>
        ${wheel.join('')}
      </body>
      ${bodies.join('')}
    </worldbody>
  </mujoco>`;
  const lever = cam240.center.clone().sub(stops[2].pivot);
  return createMujocoSimulation(engine, {xml,
    beforeStep({data, time}) {
      // Drive beyond the crest so the toes can fall into the next gap.
      // Release the servo and apply a reverse load until the next stroke.
      const clock = Math.round(time/timestep)*timestep, t = clock%2;
      if (t >= .2 && t <= 1.14) {
        const u = (t-.2)/.94, travel = 1.33*pitch;
        const pos = pitch*Math.floor(clock/2) + travel*u**3*(10 + u*(-15 + 6*u));
        const vel = travel*30*(u*(1-u))**2/.94;
        data.qfrc_applied[0] = 6000*(pos-data.qpos[0]) + 175*(vel-data.qvel[0]);
      } else {
        data.qfrc_applied[0] = -2.75 - 5*data.qvel[0];
      }
      // Upward preload and linear stiffness at the moving tangent point.
      const angle = data.qpos[3], c = Math.cos(angle), s = Math.sin(angle);
      const compression = lever.y - (s*lever.x + c*lever.y);
      data.qfrc_applied[3] = (lever.x*c - lever.y*s)*(1.1 + 17*compression);
    },
  });
}

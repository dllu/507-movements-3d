import { createMujocoSimulation } from '../mujoco/simulation.js';

export const openRopeStep = 1 / 16000;

// Open counterpart of the rod in mujoco-tightening-pulley. Each mass has
// planar translations and a contact sphere. Tendon equalities keep material
// neighbours together. The prescribed pins have no rotational constraint.
export function makeOpenRope(mujoco, {
  count, length, gravity, drag, rigidity, relaxation, radius,
  start, pins, end, velocity = () => [0, 0], obstacles = '', timestep = openRopeStep,
}) {
  const ds = length / count;
  const anchors = pins(start);
  const bodies = [], tendons = [], links = [];
  for (let i = 0; i <= count; ++i) {
    const [x, y] = [0, 1].map(k => anchors[0][k] + (end[k] - anchors[0][k]) * i / count);
    const mass = i === 0 || i === count ? ds / 2 : ds;
    // Slide ref values make qpos equal to absolute position. As in 005, a
    // large reflected inertia isolates the specified drives from reactions.
    const armature = anchors[i] ? 1e5 : 0;
    bodies.push(`<body pos="${x} ${y} 0">
      <joint type="slide" axis="1 0 0" ref="${x}" armature="${armature}" damping="${drag * mass}"/>
      <joint type="slide" axis="0 1 0" ref="${y}" armature="${armature}" damping="${drag * mass}"/>
      <geom type="sphere" size="${radius}" mass="${mass}" contype="2" conaffinity="1"/>
      <site name="s${i}"/>
    </body>`);
    if (!i) continue;
    tendons.push(`<spatial name="t${i}"><site site="s${i-1}"/><site site="s${i}"/></spatial>`);
    links.push(`<tendon tendon1="t${i}" solref=".001 1" solimp=".999 .999 .001"/>`);
  }
  const xml = `<mujoco>
    <option timestep="${timestep}" gravity="0 ${-gravity} 0" solver="Newton" jacobian="sparse"
      iterations="40" tolerance="1e-9" cone="elliptic"/>
    <default><geom contype="1" conaffinity="2" friction=".32" solref=".0008 1" solimp=".998 .998 .001"/></default>
    <worldbody>${obstacles}${bodies.join('')}</worldbody>
    <tendon>${tendons.join('')}</tendon><equality>${links.join('')}</equality>
  </mujoco>`;
  const indices = Object.keys(anchors).map(Number);
  const simulation = createMujocoSimulation(mujoco, {
    xml,
    initialize({data}) {
      for (let i = 0; i <= count; i++) data.qvel.set(velocity(i / count), 2 * i);
    },
    beforeStep({data, time}) {
      const q = data.qpos, v = data.qvel, force = data.qfrc_applied;
      const now = pins(start + data.time), next = pins(start + time);
      for (const i of indices) {
        q.set(now[i], 2 * i);
        for (let k = 0; k < 2; k++) v[2*i+k] = (next[i][k] - now[i][k]) / timestep;
      }
      // EI |second difference|² / (2 ds³), with internal bending damping.
      force.fill(0);
      const stiffness = rigidity / ds ** 3;
      for (let i = 2; i < 2 * count; i++) {
        const bend = q[i-2] + q[i+2] - 2 * q[i];
        const rate = v[i-2] + v[i+2] - 2 * v[i];
        const f = stiffness * (bend + relaxation * rate);
        force[i-2] -= f;
        force[i+2] -= f;
        force[i] += 2 * f;
      }
    },
  });
  const state = () => {
    const q = simulation.data.qpos;
    return Array.from({length:count + 1}, (_, i) => [q[2*i], q[2*i+1]]);
  };
  return Object.assign(simulation, {state, start, ds, count});
}

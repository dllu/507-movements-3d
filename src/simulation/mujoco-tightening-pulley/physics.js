import { createMujocoSimulation } from '../mujoco/simulation.js';
import { tighteningPulleyLayout, driverRadius, drivenRadius, idlerRadius, driverSpeed, runningSpeed } from './layout.js';

// A closed planar rod. MuJoCo solves link lengths, wheel contact and friction.
// The two imposed inputs are the motor speed and the centre of B. Neither
// the rope nodes nor the output and idler bearings have a drive.
export const startTime = 2;
export function makeTighteningPulleyPhysics(mujoco, {timestep = 0.0005, count = 112} = {}) {
  const layout = tighteningPulleyLayout();
  const {curve, top, bottom, idlerAt} = layout;
  const step = curve.getLength() / count;
  const points = Array.from({length: count}, (_, i) => curve.getPoint(i / count));
  const initial = points.flatMap(p => [p.x, p.y]);
  const nodes = [], tendons = [], links = [];
  // In the plane, sphere contact is circle contact. The wheel proxies are
  // inflated to the pitch line less the small node radius. This puts traction
  // at the rope centreline and avoids giving each material point free roll.
  const nodeRadius = 0.001;
  for (const [i, p] of points.entries()) {
    const next = (i + 1) % count;
    nodes.push(`<body pos="${p.x} ${p.y} 0">
      <joint type="slide" axis="1 0 0" damping="${step * 0.5}"/>
      <joint type="slide" axis="0 1 0" damping="${step * 0.5}"/>
      <geom size="${nodeRadius}" mass="${step}" contype="2" conaffinity="1"/><site name="s${i}"/>
    </body>`);
    tendons.push(`<spatial name="t${i}"><site site="s${i}"/><site site="s${next}"/></spatial>`);
    // A tendon equality specifies displacement from its initial chord.
    // Give all links the same rest length with a little installed preload.
    const offset = step * (1 - 0.0008) - p.distanceTo(points[next]);
    links.push(`<tendon tendon1="t${i}" polycoef="${offset} 0 0 0 0" solref=".003 1" solimp=".998 .998 .001"/>`);
  }
  const xml = `<mujoco>
    <option timestep="${timestep}" gravity="0 -6 0" solver="Newton" jacobian="sparse" iterations="40" tolerance="1e-8" cone="elliptic"/>
    <default><geom type="sphere" contype="1" conaffinity="2" friction=".2" solref=".003 1" solimp=".99 .99 .001"/></default>
    <worldbody>
      <body pos="${top.x} ${top.y} 0">
        <joint axis="0 0 1"/><inertial pos="0 0 0" mass="10000" diaginertia="10000 10000 10000"/>
        <geom size="${driverRadius - nodeRadius}"/>
      </body>
      <body pos="${bottom.x} ${bottom.y} 0">
        <joint axis="0 0 1" damping="1.5" frictionloss="3" solreffriction=".005 1" solimpfriction=".9999 .9999 .0001"/>
        <inertial pos="0 0 0" mass="2.3" diaginertia="2.3 2.3 2.3"/>
        <geom size="${drivenRadius - nodeRadius}"/>
      </body>
      <body>
        <joint type="slide" axis="1 0 0" armature="10000"/>
        <joint type="slide" axis="0 1 0" armature="10000"/>
        <joint axis="0 0 1" damping=".09"/>
        <inertial pos="0 0 0" mass=".12" diaginertia=".12 .12 .12"/>
        <geom size="${idlerRadius - nodeRadius}"/>
      </body>
      ${nodes.join('')}
    </worldbody>
    <tendon>${tendons.join('')}</tendon>
    <equality>${links.join('')}</equality>
  </mujoco>`;

  // Coordinates in XML order: motor, output, idler x/y/spin, node x/y pairs.
  const base = 5;
  const simulation = createMujocoSimulation(mujoco, {
    xml,
    initialize({data}) {
      const v = data.qvel;
      const center = idlerAt(startTime);
      data.qpos.set([center.x, center.y], 2);
      v[0] = -driverSpeed;
      v[1] = -runningSpeed / drivenRadius;
      v[4] = runningSpeed / idlerRadius;
      for (let i = 0; i < count; i++) {
        const tangent = curve.getTangent(i / count);
        v[base + 2 * i] = runningSpeed * tangent.x;
        v[base + 2 * i + 1] = runningSpeed * tangent.y;
      }
    },
    beforeStep({data, time}) {
      const q = data.qpos, v = data.qvel, force = data.qfrc_applied;
      const center = idlerAt(startTime + data.time), next = idlerAt(startTime + time);
      q[2] = center.x;
      q[3] = center.y;
      v[0] = -driverSpeed;
      v[2] = (next.x - center.x) / timestep;
      v[3] = (next.y - center.y) / timestep;

      // Discrete bending energy EI |p[i-1] - 2p[i] + p[i+1]|² / (2 ds³)
      // with Kelvin-Voigt damping. Each triplet exerts zero net force.
      force.fill(0);
      const stiffness = 1.65 / step ** 3;
      for (let i = 0; i < initial.length; i++) {
        const j = (i + 2) % initial.length, k = (i + initial.length - 2) % initial.length;
        const bend = initial[j] + q[base+j] + initial[k] + q[base+k] - 2 * (initial[i] + q[base+i]);
        const rate = v[base+j] + v[base+k] - 2 * v[base+i];
        const f = stiffness * (bend + 0.012 * rate);
        force[base+j] -= f;
        force[base+k] -= f;
        force[base+i] += 2 * f;
      }
    },
  });
  const state = () => {
    const {time, qpos} = simulation.data;
    return {
      time: startTime + time, driven: qpos[1], idler: qpos[4],
      points: points.map((p, i) => p.clone().set(p.x + qpos[base+2*i], p.y + qpos[base+2*i+1], 0)),
    };
  };
  return Object.assign(simulation, {state, layout});
}

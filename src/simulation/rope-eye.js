import * as THREE from 'three';
import { makeLaidRopeMesh } from './laid-rope.js';
import { PALETTE, matte } from './primitives.js';

// A seized eye. The origin is the centre of the ring stock at the bearing
// point. The stock runs along X, the line leaves along Y and the loop goes
// through the eye in Z. The short end is tucked under the binding.
export function makeRopeEyeKnot({ropeRadius: r, wireRadius: w, halfDepth = 0, material = matte(PALETTE.rope, {roughness: .82, metalness: .02})}) {
  const group = new THREE.Group();
  const bend = w + .88*r, neck = w + 1.6*r + halfDepth, exitHeight = neck + 2.12*r;
  const point = (y,z) => new THREE.Vector3(0,y,z);
  const path = new THREE.CurvePath();
  path.add(new THREE.CubicBezierCurve3(point(exitHeight,0), point(neck+.15*r,0),
    point(bend+halfDepth,-bend-halfDepth), point(0,-bend-halfDepth)));
  // A round wire needs a semicircle. The thick cheek on 154 needs two
  // quarter turns with a straight run through the depth of the bore.
  const quarter = side => {
    const turn = new THREE.Curve();
    turn.getPoint = t => {
      const angle = Math.PI*(side < 0 ? 1+t/2 : 1.5+t/2);
      return point(bend*Math.sin(angle),side*halfDepth+bend*Math.cos(angle));
    };
    path.add(turn);
  };
  quarter(-1);
  if (halfDepth) path.add(new THREE.LineCurve3(point(-bend,-halfDepth),point(-bend,halfDepth)));
  quarter(1);
  path.add(new THREE.CubicBezierCurve3(point(0,bend+halfDepth),point(bend+halfDepth,bend+halfDepth),
    point(neck,.95*r),point(neck+1.02*r,.93*r)));
  const loop = makeLaidRopeMesh(path, material, {radius:.88*r, tubularSegments:52});
  loop.userData.role = 'rope-bight-through-eye';

  const binding = makeRopeSeizing(material, r, {tapered:true, width:1.85});
  binding.position.y = neck + 1.03*r;
  group.add(loop, binding);
  group.userData = {role:'seized-rope-eye', exitHeight, ropeRadius:r, wireRadius:w};
  return group;
}

export function makeRopeSeizing(material, r, {height=2.06*r, width=2, tapered=false} = {}) {
  // Small cord wound around the doubled line. Taper to the single rope
  // above the tuck. Bury both ends of the seizing on the back.
  const turns = 4, points = [];
  for (let i = 0; i <= turns*24; ++i) {
    const t = i/(turns*24), a = 2*Math.PI*turns*t;
    const tuck = Math.min(1, 40*t, 40*(1-t));
    const taper = tapered ? THREE.MathUtils.smoothstep(t,.3,.95) : 0;
    points.push(new THREE.Vector3(.97*r*Math.sin(a), height*(t-.5),
      -r*(width-(width-1)*taper)*Math.cos(a)*(.62+.38*tuck)));
  }
  const binding = new THREE.Mesh(new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(points), turns*32, height/(turns*2)*1.05, 10, false), material);
  binding.userData.role = 'rope-eye-seizing';
  return binding;
}

// Keep the ideal attachment points and the free-rope length used by the
// transmission. Draw only the part between the two bindings. Offsets run
// from a nominal endpoint towards the free span, to the centre of the wire.
export function tieRopeEyes(mesh, {radius, start, end}) {
  const ends = [start, end].map((eye, i) => {
    if (!eye) return null;
    const {wireRadius,halfDepth} = eye;
    const knot = makeRopeEyeKnot({ropeRadius:eye.radius ?? radius, wireRadius, halfDepth, material:mesh.material});
    knot.userData.end = i;
    mesh.add(knot);
    return {knot, eye};
  });
  mesh.userData.fitRopeEyes = (curve, length) => {
    const trim = ends.map((eye, i) => {
      if (!eye) return 0;
      const {knot,eye:{offset=0,roll=0,center,seatRadius=0}} = eye;
      const anchor = curve.getPointAt(i);
      const y = curve.getPointAt(i ? .9999 : .0001).sub(anchor).normalize();
      const height = knot.userData.exitHeight;
      let distance = offset + height;
      knot.position.copy(anchor).addScaledVector(y,offset);
      if (center) {
        // On an inclined lead the bearing moves around the eye. Intersect
        // the straight rope with the circle traced by the binding's exit.
        const projection = center.dot(y);
        const reach = seatRadius + height;
        distance = projection + Math.sqrt(reach*reach - center.lengthSq() + projection*projection);
        y.multiplyScalar(distance).sub(center).normalize();
        knot.position.copy(anchor).add(center).addScaledVector(y,seatRadius);
      }
      const normal = new THREE.Vector3(0,0,1);
      const x = new THREE.Vector3().crossVectors(y,normal).normalize();
      const z = new THREE.Vector3().crossVectors(x,y);
      knot.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
      knot.rotateY(roll);
      return distance;
    });
    const span = length - trim[0] - trim[1];
    const path = new THREE.Curve();
    const parameter = t => THREE.MathUtils.clamp((trim[0] + t*span)/length,0,1);
    path.getPoint = path.getPointAt = t => curve.getPointAt(parameter(t));
    path.getTangentAt = t => curve.getTangentAt(parameter(t));
    return {path, start:trim[0], span};
  };
}

// The tackle blocks define the endpoint 0.09 above the eye centre
// before scaling. Seat the bend on the wire's 0.075 pitch radius.
export function blockEye(scale = 1) {
  return {wireRadius:.022*scale, offset:-.015*scale};
}

// A hole through a flat plate takes a stopper on the far side. Keep the
// stopper fixed in the plate as the lead swings, even when a loose end
// falls past horizontal. The elbow turns inside the mouth of the hole.
export function threadRopeEnd(mesh, {radius, through, depth}) {
  const r = radius * .82;
  const tail = new THREE.CatmullRomCurve3([
    [0,0,0], [0,-2,0], [-.45,-4.1,.1], [-2.4,-4.15,.4],
    [-2.9,-2.5,1.35], [-1.45,-1.35,2], [1.2,-1.18,1.65],
    [2.05,-1.8,-.45], [.7,-2.65,-1.95], [-1.58,-2.75,-1.5],
    [-1.65,-2.8,.4], [-1.05,-3.7,2.12], [-.6,-5,2.65],
  ].map(p => new THREE.Vector3(...p).multiplyScalar(r)));
  const stopper = makeLaidRopeMesh(tail, mesh.material, {radius:r,tubularSegments:72});
  stopper.userData.role = 'rope-stopper-at-through-hole';
  stopper.quaternion.setFromUnitVectors(new THREE.Vector3(0,-1,0),through);
  mesh.add(stopper);
  mesh.userData.fitRopeEyes = (curve, length) => {
    const end = curve.getPointAt(1);
    stopper.position.copy(end).addScaledVector(through,depth);
    const corner = 1.45 * radius, straight = length - corner;
    const bend = new THREE.QuadraticBezierCurve3(curve.getPointAt(straight/length),
      end, end.clone().addScaledVector(through,corner));
    const bendLength = bend.getLength(), span = straight + bendLength + depth - corner;
    const path = new THREE.Curve();
    path.getPoint = path.getPointAt = t => {
      const d = t*span;
      if (d < straight) return curve.getPointAt(d/length);
      if (d < straight+bendLength) return bend.getPointAt((d-straight)/bendLength);
      return end.clone().addScaledVector(through,corner+d-straight-bendLength);
    };
    // getPoint already uses arc length, including across the bend.
    path.getTangentAt = t => path.getTangent(t);
    return {path, start:0, span};
  };
}

import * as THREE from 'three';
import { circle, poly, plate, ring, polygonClipping } from './finite-plate-geometry.js';

import { tangentNormal, tangentProfile } from './tangent-profile.js';

// The centreline runs from the small rounded grip through a to the c pin.
// Offset both lower tangents by the return radius to find the centre of
// the hollow fillet. The outer elbow is a circular land centred on a itself.
function leverOutline(g) {
  const grip = [...g.sourceHandlePoint.clone().sub(g.fulcrum).toArray(), 0.078];
  const pivot = [0, 0, 0.25];
  const end = [...g.sourceShortAnchor.clone().sub(g.fulcrum).toArray(), 0.19];
  const a = tangentNormal(grip, pivot), b = tangentNormal(pivot, end);
  const radius = 0.78;
  const offset = (pivot[2] + radius) / Math.cos((b - a) / 2);
  const mid = (a + b) / 2;
  const fillet = [offset * Math.cos(mid), offset * Math.sin(mid), -radius];
  return poly(tangentProfile([grip, fillet, end, pivot]));
}

export function installAlternatingPawl236(root) {
  const { blocks: b, geometry: g } = root.userData;
  const replace = (mesh, geometry) => { mesh.geometry.dispose(); mesh.geometry = geometry; };
  // b and c are separate in the drawing, so they can run side by side
  // in one tooth band.
  const plane = g.ratchetPlaneZ;
  const leverZ = b.lever.position.z;
  const pins = [];
  for (const pawl of [b.longPawl, b.shortPawl]) {
    const { body, pivotHub, length } = pawl.userData;
    // Brown's straight pawls b and c lie in the wheel's plane; each ends in
    // a wedge whose rounded toe, of the working nose radius, seats in the
    // tooth root. No cranked foot or cross-pin reaches back.
    const r = g.pawlNoseRadius, toe = [], [toeFrom, toeTo] = g.pawlToeArc(length);
    for (let i = 0; i <= 24; i++) {
      const angle = toeFrom + (toeTo - toeFrom) * i / 24;
      toe.push([length + r * Math.cos(angle), r * Math.sin(angle)]);
    }
    // The same flanks bound the idle pawl's riding solve in the kinematics.
    // The trailing edge tapers toward the toe so the next tooth's tip passes
    // clear of it at the end of the stroke.
    const [lower, upper] = g.pawlFlankPolylines(length);
    const outline = polygonClipping.union(poly([
      ...lower.slice(1).reverse(), ...toe, ...upper.slice(1),
    // A round eye boss with a solid wall round the hinge pin's bore.
    ]), poly(circle([0, 0], 0.14, 64)));
    replace(body, plate(polygonClipping.difference(outline, poly(circle([0, 0], 0.105, 64))), -0.065, 0.065));
    replace(pivotHub, ring(0.071, 0.105, -0.076, 0.076, 64));
    pivotHub.rotation.set(0, 0, 0);
    const pinBack = leverZ - 0.13, pinFront = plane + 0.10;
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, pinFront - pinBack, 64), pivotHub.material);
    pin.rotation.x = Math.PI / 2;
    pin.position.z = (pinFront + pinBack) / 2 - plane;
    pin.userData.role = `${pawl.userData.role}-hinge-pin`;
    pawl.add(pin); pins.push(pin);
  }
  // Drill the actual lever web as well as its visible eye rings.
  const holes = b.leverJoints.map(joint => poly(circle([joint.position.x, joint.position.y], 0.141, 64)));
  replace(b.leverBody, plate(polygonClipping.difference(leverOutline(g), ...holes), -0.09, 0.09));
  b.leverJoints.forEach((joint, i) => {
    joint.position.z = 0;
    replace(joint.children[0], ring(i === 1 ? 0.081 : 0.071, 0.14, -0.105, i === 1 ? 0.105 : 0.09, 64));
  });
  replace(b.ratchet.userData.hub, ring(0.102, 0.34, -0.11, 0.11, 96));
  const index = b.ratchet.userData.indicator;
  replace(index, new THREE.BoxGeometry(0.045, 0.55, 0.012));
  index.position.set(0, 0.8, g.ratchetDepth / 2 + 0.006);
  // Frame the lever's whole swing: its handle rises 2A above the drawn pose.
  const bounds = new THREE.Box3(new THREE.Vector3(-4.02, -2.42, -0.65), new THREE.Vector3(2.43, 4.94, 1.2));
  for (const angle of [g.leverBias - g.leverAmplitude, g.leverBias, g.leverBias + g.leverAmplitude]) {
    const handle = g.sourceHandlePoint.clone().sub(g.fulcrum).rotateAround(new THREE.Vector2(), angle).add(g.fulcrum);
    bounds.expandByPoint(new THREE.Vector3(handle.x, handle.y + 0.15, 0));
  }
  root.userData.cameraFitBounds.copy(bounds);
  b.activeContactMarker.visible = false;
  root.userData.workingParts236 = { pins };
  root.userData.minimumDisplayCycleSeconds = 6;
  root.userData.hideGround = true;
  root.userData.reconstructionNote = 'The pawls share the wheel plane in front of the bent handle. Each returns over one tooth per full swing. The two strokes share one pitch of advance, including the distance the wheel coasts through each reversal. Brown specifies nearly continuous motion but leaves the stroke and tooth count per cycle open. The rounded toes seat against both sides of a tooth root. During return a rigid pawl follows the tooth outline with prescribed inward acceleration as it drops. Lever reversals and flywheel speed are prescribed. Contact forces, hinge bias, inertia and load are not dynamically solved.';
  root.userData.contactQualification236 = {
    contact: 'rounded toe seated in the root, touching the steep face and the previous tooth back; drive normal is the face normal',
    normalConvention: 'wheel-to-pawl; its negative gives the force on the wheel',
    return: 'idle pawl tracked continuously on the tooth outline with prescribed-acceleration drops; the flywheel coasts on (at no less than 85% of its driving speed) until the returning toe, seated in its root, catches its face',
    source: 'Official page checked: no inline animation registration.',
  };
  root.traverse(o => {
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
    for (const material of [].concat(o.material ?? [])) material.fog = false;
  });
}

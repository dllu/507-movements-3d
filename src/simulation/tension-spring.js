import * as THREE from 'three';
import { fitSpringLength } from './spring-length.js';
import { tubePathUpdater } from './update-tube-path.js';

// A round-wire extension spring along local Y. Both stud ends lie on axis.
// Each end lead leaves its stud axially and joins the helix tangentially.
// The active turns open under tension and narrow to supply the extra rise.
export function tensionSpringGeometry({ turns, radius, wireRadius, lead, referenceSpan }) {
  const angle = 2 * Math.PI * turns;
  const path = new class extends THREE.Curve {
    constructor() {
      super();
      this.arcLengthDivisions = 96 * turns;
      this.rise = referenceSpan - 2 * lead;
      this.radius = radius;
    }

    endLead(u, point) {
      const v = 1 - u;
      const run = this.rise / angle;
      return point.set(
        this.radius * u * u * (3 - 2 * u),
        3 * v * v * u * lead * 0.5 + 3 * v * u * u * (lead - run * 0.7) + u ** 3 * lead,
        -3 * v * u * u * this.radius * 0.7,
      );
    }

    getPoint(t, point = new THREE.Vector3()) {
      const u = (t * (turns + 1) - 0.5) / turns;
      if (u < 0) return this.endLead(2 * t * (turns + 1), point);
      if (u > 1) {
        this.endLead(2 * (1 - t) * (turns + 1), point);
        return point.set(point.x, this.rise + 2 * lead - point.y, -point.z);
      }
      return point.set(this.radius * Math.cos(angle * u), lead + this.rise * u,
        this.radius * Math.sin(angle * u));
    }
  }();
  const point = new THREE.Vector3(), previous = new THREE.Vector3();
  const lengthAt = r => {
    path.radius = r;
    let length = Math.hypot(angle * r, path.rise);
    previous.set(0, 0, 0);
    for (let i = 1; i <= 64; i++) {
      path.endLead(i / 64, point);
      length += 2 * previous.distanceTo(point);
      previous.copy(point);
    }
    return length;
  };
  const referenceLength = lengthAt(radius);
  const geometry = new THREE.TubeGeometry(path, 40 * turns, wireRadius, 16, false);
  const refill = tubePathUpdater(geometry);
  const update = span => {
    if (span === geometry.userData.coil?.span) return;
    path.rise = span - 2 * lead;
    path.radius = fitSpringLength(lengthAt, referenceLength, 0.8 * radius, 1.2 * radius);
    path.updateArcLengths();
    refill(path);
    geometry.userData.coil = {turns, radius: path.radius, wireRadius, span, referenceLength};
  };
  update(referenceSpan);
  return {geometry, update};
}

import * as THREE from 'three';
import { matte } from './primitives.js';

export function makeDynamicLeafStrip({
  color,
  pointCount = 65,
  thickness,
  width,
}) {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(pointCount * 4 * 3);
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const indices = [];
  for (let pointIndex = 0; pointIndex < pointCount - 1; pointIndex += 1) {
    const first = pointIndex * 4;
    const second = first + 4;
    for (let side = 0; side < 4; side += 1) {
      const nextSide = (side + 1) % 4;
      indices.push(
        first + side,
        second + side,
        second + nextSide,
        first + side,
        second + nextSide,
        first + nextSide,
      );
    }
  }
  // End caps wound outward like the side walls: the corner ring runs
  // anticlockwise about -tangent, so the first cap keeps its order and the
  // last is reversed.
  indices.push(0, 1, 2, 0, 2, 3);
  const last = (pointCount - 1) * 4;
  indices.push(last, last + 2, last + 1, last, last + 3, last + 2);
  geometry.setIndex(indices);
  const material = matte(color, {
    metalness: 0.22,
    roughness: 0.48,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  const widthAxis = new THREE.Vector3(0, 0, 1);
  const tangent = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const corner = new THREE.Vector3();

  mesh.userData.setCenterline = (points) => {
    if (points.length !== pointCount) {
      throw new RangeError(
        `Leaf strip expected ${pointCount} points, received ${points.length}.`,
      );
    }
    for (let pointIndex = 0; pointIndex < pointCount; pointIndex += 1) {
      if (pointIndex === 0) {
        tangent.subVectors(points[1], points[0]);
      } else if (pointIndex === pointCount - 1) {
        tangent.subVectors(points.at(-1), points.at(-2));
      } else {
        tangent.subVectors(points[pointIndex + 1], points[pointIndex - 1]);
      }
      tangent.normalize();
      normal.crossVectors(widthAxis, tangent).normalize();
      const center = points[pointIndex];
      const vertexOffset = pointIndex * 12;
      const signs = [
        [1, 1],
        [-1, 1],
        [-1, -1],
        [1, -1],
      ];
      for (let cornerIndex = 0; cornerIndex < signs.length; cornerIndex += 1) {
        const [widthSign, thicknessSign] = signs[cornerIndex];
        corner.copy(center)
          .addScaledVector(widthAxis, widthSign * width / 2)
          .addScaledVector(normal, thicknessSign * thickness / 2);
        corner.toArray(positions, vertexOffset + cornerIndex * 3);
      }
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    mesh.userData.centerlinePoints = points;
  };
  mesh.userData.pointCount = pointCount;
  mesh.userData.thickness = thickness;
  mesh.userData.width = width;
  return mesh;
}

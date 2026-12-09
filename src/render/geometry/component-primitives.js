import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MAT } from '../materials/palette.js';

export const rounded = (group, material, x, y, z, w, h, d, radius = .025, segments = 2) => {
  const geometry = new RoundedBoxGeometry(w, h, d, segments, Math.min(radius, w / 3, h / 3, d / 3));
  const mesh = new THREE.Mesh(geometry, material); mesh.position.set(x, y, z); group.add(mesh); return mesh;
};

export const cylinder = (group, material, x, y, z, radius, height, axis = 'y', segments = 24) => {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, segments), material);
  if (axis === 'z') mesh.rotation.x = Math.PI / 2;
  if (axis === 'x') mesh.rotation.z = Math.PI / 2;
  mesh.position.set(x, y, z); group.add(mesh); return mesh;
};

export function link(group, a, b, width = .075, depth = width, material = MAT.plasticWhite) {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
  const mesh = rounded(group, material, 0, 0, 0, width, from.distanceTo(to), depth, width * .20);
  mesh.position.copy(from).add(to).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
  return mesh;
}

export function tube(group, points, radius = .012, material = MAT.plasticGrey) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, radius, 8), material);
  group.add(mesh); return mesh;
}

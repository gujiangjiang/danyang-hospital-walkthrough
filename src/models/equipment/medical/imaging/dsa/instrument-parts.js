import * as THREE from 'three';
import { MAT } from '../../../../../render/materials/palette.js';
import { batch } from '../../../../../render/geometry/batch.js';
import { block } from '../../../../../render/geometry/mesh-primitives.js';

// 建筑15 fixes the room, doors, FHC1814 window and scrub basin. Its note
// delegates equipment to 建施30 (not supplied); these are preview fittings,
// informed by the ceiling-mounted angiography room in Philips Azurion 7 C20.
export function rounded(group, material, x, y, z, w, h, d, radius = .04) {
  const shape = new THREE.Shape();
  const r = Math.min(radius, w / 2, d / 2);
  shape.moveTo(-w / 2 + r, -d / 2);
  shape.lineTo(w / 2 - r, -d / 2); shape.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + r);
  shape.lineTo(w / 2, d / 2 - r); shape.quadraticCurveTo(w / 2, d / 2, w / 2 - r, d / 2);
  shape.lineTo(-w / 2 + r, d / 2); shape.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r);
  shape.lineTo(-w / 2, -d / 2 + r); shape.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + r, -d / 2);
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape,
    { depth: h, bevelEnabled: false, curveSegments: 6 }), material);
  mesh.rotation.x = Math.PI / 2;
  mesh.position.set(x, y + h / 2, z);
  group.add(mesh);
  return mesh;
}

export function link(group, a, b, radius, material = MAT.plasticWhite) {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, from.distanceTo(to), 16), material);
  mesh.position.copy(from).add(to).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
  group.add(mesh);
  return mesh;
}

export function beam(group, a, b, width, depth, material = MAT.plasticWhite) {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
  const mesh = block(group, material, 0, 0, 0, width, from.distanceTo(to), depth);
  mesh.position.copy(from).add(to).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
  return mesh;
}

export function pivot(group, x, y, z, radius, depth, axis = 'y') {
  const g = new THREE.Group();
  for (const [r, h, mat] of [[radius, depth, MAT.plasticWhite], [radius * .72, depth + .008, MAT.aluminium],
    [radius * .52, depth + .016, MAT.plasticGrey]]) {
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24), mat));
  }
  if (axis === 'z') g.rotation.x = Math.PI / 2;
  g.position.set(x, y, z); group.add(g);
  return g;
}

export function hose(group, points, radius = .012, material = MAT.plasticDark) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, radius, 8), material);
  group.add(mesh); return mesh;
}

export function component(mesh, name) {
  mesh.name = `DSA · ${name}`;
  mesh.traverse(part => { part.userData.keepSeparate = true; });
  mesh.userData.dsaComponent = name;
  return mesh;
}

export function finishEquipment(object) {
  // Batch each device locally so its full geometry remains inspectable after
  // the building pass, without keeping every small screw as a draw call.
  batch(object);
  object.traverse(mesh => { if (mesh.isMesh) mesh.userData.keepSeparate = true; });
  return object;
}

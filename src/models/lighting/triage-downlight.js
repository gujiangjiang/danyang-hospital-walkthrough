import * as THREE from 'three';

const rim = new THREE.MeshStandardMaterial({ color: 0xe5e9e4, roughness: .62 });
const dark = new THREE.MeshStandardMaterial({ color: 0x485651, roughness: .88 });
const lens = new THREE.MeshStandardMaterial({ color: 0xfff6e8,
  emissive: 0xffefd8, emissiveIntensity: 1.3, roughness: .4 });

export function triageDownlight(group, { kind, x, z, w, yaw }, y) {
  const fitting = new THREE.Group();
  fitting.position.set(x, y, z);
  fitting.rotation.y = yaw;
  const ring = new THREE.Mesh(new THREE.RingGeometry(.040, w / 2, 32), rim);
  ring.rotation.x = Math.PI / 2;
  fitting.add(ring);
  const recess = new THREE.Mesh(new THREE.CircleGeometry(.041, 32), dark);
  recess.rotation.x = Math.PI / 2;
  recess.position.y = .024;
  fitting.add(recess);
  const wash = kind.startsWith('wash-');
  const inner = new THREE.Mesh(new THREE.CircleGeometry(wash ? .025 : .029, 28), lens);
  inner.rotation.x = Math.PI / 2 + (wash ? kind === 'wash-rear' ? -.26 : .26 : 0);
  inner.position.y = .012;
  fitting.add(inner);
  group.add(fitting);
}

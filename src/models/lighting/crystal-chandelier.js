import * as THREE from 'three';
import { finish } from '../../render/materials/finishes.js';

const crystal = new THREE.MeshPhysicalMaterial({ color: 0xe4ecec, metalness: .18, roughness: .17,
  clearcoat: 1, clearcoatRoughness: .12 });

const warmCrystal = new THREE.MeshStandardMaterial({ color: 0xffebd2, emissive: 0xffd9a7, emissiveIntensity: .53,
  metalness: .12, roughness: .21 });

const prism = new THREE.OctahedronGeometry(1);

export function chandelier(parent, x, y, z) {
  const group = new THREE.Group();
  group.name = '住院部门厅 · 水晶吊灯';
  group.position.set(x, y, z);
  parent.add(group);
  const metal = finish.brass;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(.023, .023, .89, 16), metal);
  stem.position.y = -.445;
  group.add(stem);

  // Four tiers of faceted pendants taper to an illuminated centre drop.
  for (const [radius, level, count, length] of [[1.03, -.87, 36, .33], [.79, -1.06, 28, .39],
    [.54, -1.26, 20, .40], [.29, -1.46, 12, .36]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, .018, 7, 64), metal);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = level;
    group.add(ring);
    for (let i = 0; i < count; i++) {
      const a = (i + .5) * 2 * Math.PI / count;
      const pendant = new THREE.Mesh(prism, i % 3 ? crystal : warmCrystal);
      pendant.position.set(radius * Math.cos(a), level - length / 2, radius * Math.sin(a));
      pendant.rotation.y = -a;
      pendant.scale.set(.044, length / 2, .054);
      group.add(pendant);
    }
  }
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, 1.04, 8), metal);
    arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a), 0, Math.sin(a)));
    arm.position.set(Math.cos(a) * .51, -.87, Math.sin(a) * .51);
    group.add(arm);
  }
  const heart = new THREE.Mesh(prism, warmCrystal);
  heart.position.y = -1.66;
  heart.scale.set(.16, .25, .16);
  group.add(heart);
}

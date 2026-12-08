import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { put, cyl } from '../../render/geometry/model-parts.js';

export function plant({ s = 1 } = {}) {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.19, 0.42, 16), MAT.plantPot);
  pot.position.y = 0.21;
  pot.castShadow = true;
  g.add(pot);
  put(g, cyl(0.03, 0.5, MAT.plant, 6), 0, 0.62, 0);
  for (let i = 0; i < 14; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 5), MAT.plant);
    leaf.scale.set(0.35, 0.1, 1);
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 0.3;
    leaf.position.set(Math.cos(a) * r, 0.75 + Math.random() * 0.7, Math.sin(a) * r);
    leaf.rotation.set(Math.random() * 0.7 - 0.35, a, Math.random() * 0.7 - 0.35);
    g.add(leaf);
  }
  g.scale.setScalar(s);
  return g;
}

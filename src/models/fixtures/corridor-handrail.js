import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { put, box } from '../../render/geometry/model-parts.js';

export function handrail(len = 3, { y = 0.95, z = 0 } = {}) {
  const g = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, len, 10), MAT.wood);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, y, z);
  bar.castShadow = true;
  g.add(bar);
  for (let i = 0; i <= Math.floor(len / 1.5); i++) {
    const b = box(0.12, 0.03, 0.03, MAT.aluminium);
    b.position.set(-len / 2 + i * 1.5, y - 0.02, z - 0.06);
    g.add(b);
  }
  put(g, box(len, 0.12, 0.02, MAT.wallAccent), 0, y - 0.28, z - 0.09);
  return g;
}

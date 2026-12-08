import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { put, box } from '../../render/geometry/model-parts.js';

export function privacyScreen() {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const p = box(0.02, 1.7, 0.55, MAT.fabricGrey);
    p.position.set(0, 0.9, -0.55 + i * 0.55);
    p.rotation.y = (i % 2 ? 1 : -1) * 0.5;
    g.add(p);
    for (const side of [-1, 1]) {
      const x = Math.sin(p.rotation.y) * side * .23, z = p.position.z + Math.cos(p.rotation.y) * side * .23;
      put(g, box(.11, .06, .10, MAT.plasticGrey), x, .03, z);
    }
  }
  return g;
}

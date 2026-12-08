import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { put, box, cyl } from '../../../../render/geometry/model-parts.js';

export function medCart() {
  const g = new THREE.Group();
  put(g, box(0.6, 0.08, 0.46, MAT.plasticWhite), 0, 0.82, 0);
  for (let i = 0; i < 4; i++) {
    put(g, box(0.56, 0.16, 0.42, i === 0 ? MAT.plasticGrey : MAT.plasticWhite), 0, 0.7 - i * 0.18, 0);
    put(g, box(0.24, 0.02, 0.02, MAT.darkMetal), 0, 0.66 - i * 0.18, 0.22);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const w = cyl(0.05, 0.03, MAT.rubber, 8);
    w.rotation.z = Math.PI / 2;
    put(g, w, sx * 0.24, 0.05, sz * 0.18);
  }
  put(g, box(0.3, 0.05, 0.2, MAT.plasticGrey), 0, 0.88, 0.05);
  return g;
}

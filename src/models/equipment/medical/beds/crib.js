import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { put, box, cyl } from '../../../../render/geometry/model-parts.js';

export function crib() {
  const g = new THREE.Group();
  put(g, box(0.62, 0.06, 1.0, MAT.plasticWhite), 0, 0.72, 0);
  put(g, box(0.58, 0.08, 0.94, MAT.bedSheet), 0, 0.8, 0);
  for (const s of [-1, 1]) {
    put(g, box(0.05, 0.55, 0.05, MAT.plasticWhite), s * 0.3, 0.95, 0.48);
    put(g, box(0.05, 0.55, 0.05, MAT.plasticWhite), s * 0.3, 0.95, -0.48);
    put(g, box(0.04, 0.4, 1.0, MAT.glassFrost), s * 0.3, 1.0, 0);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    put(g, cyl(0.02, 0.7, MAT.chrome, 8), sx * 0.28, 0.36, sz * 0.45);
    const w = cyl(0.05, 0.03, MAT.rubber, 8);
    w.rotation.z = Math.PI / 2;
    put(g, w, sx * 0.28, 0.06, sz * 0.45);
  }
  return g;
}

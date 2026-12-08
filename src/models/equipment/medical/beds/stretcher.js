import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { put, box, cyl } from '../../../../render/geometry/model-parts.js';

export function stretcher() {
  const g = new THREE.Group();
  put(g, box(0.72, 0.09, 1.95, MAT.plasticWhite), 0, 0.72, 0);
  put(g, box(0.7, 0.1, 1.85, MAT.bedSheet), 0, 0.8, 0);
  put(g, box(0.72, 0.04, 0.42, MAT.bedSheet), 0, 0.88, -0.72);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      put(g, box(0.035, 0.26, 0.035, MAT.chrome), s * 0.35, 1.0, -0.6 + i * 0.6);
    }
    put(g, cyl(0.022, 1.3, MAT.chrome, 10), s * 0.36, 1.06, 0).rotation.x = Math.PI / 2;
  }
  put(g, box(0.6, 0.1, 0.5, MAT.aluminium), 0, 0.52, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    put(g, box(0.04, 0.42, 0.04, MAT.chrome), sx * 0.3, 0.32, sz * 0.62);
    const w = cyl(0.07, 0.035, MAT.rubber, 10);
    w.rotation.z = Math.PI / 2;
    put(g, w, sx * 0.32, 0.07, sz * 0.62);
  }
  return g;
}

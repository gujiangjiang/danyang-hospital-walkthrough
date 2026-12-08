import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { put, box, cyl } from '../../../render/geometry/model-parts.js';

export function linenTrolley() {
  const g = new THREE.Group();
  put(g, box(0.7, 0.08, 0.5, MAT.aluminium), 0, 0.7, 0);
  put(g, box(0.66, 0.22, 0.46, MAT.bedSheet), 0, 0.85, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    put(g, cyl(0.02, 0.7, MAT.chrome, 8), sx * 0.32, 0.35, sz * 0.22);
    const w = cyl(0.05, 0.03, MAT.rubber, 8);
    w.rotation.z = Math.PI / 2;
    put(g, w, sx * 0.32, 0.05, sz * 0.22);
  }
  put(g, cyl(0.02, 0.9, MAT.chrome, 8), -0.36, 1.0, 0);
  put(g, box(0.5, 0.02, 0.02, MAT.chrome), -0.12, 1.45, 0);
  return g;
}

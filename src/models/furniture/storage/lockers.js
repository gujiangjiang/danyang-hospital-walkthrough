import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { put, box } from '../../../render/geometry/model-parts.js';

export function lockers(n = 4, { h = 1.9 } = {}) {
  const g = new THREE.Group();
  g.userData.lockerBank = { compartments: n, front: [0, 0, 1] };
  const w = 0.42;
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * w;
    put(g, box(w - 0.02, h, 0.45, MAT.laminate), x, h / 2, 0);
    put(g, box(w - 0.06, 0.34, 0.02, MAT.plasticGrey), x, h - 0.3, 0.235);
    put(g, box(0.03, 0.09, 0.03, MAT.darkMetal), x + w / 2 - 0.08, h / 2, 0.24);
    for (let v = 0; v < 3; v++) {
      put(g, box(0.02, 0.02, 0.02, MAT.darkMetal), x, h - 0.42 - v * 0.05, 0.24);
    }
  }
  put(g, box(n * w, 0.05, 0.5, MAT.aluminium), 0, h + 0.02, 0);
  return g;
}

import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { put, box } from '../../../render/geometry/model-parts.js';

export function desk({ w = 1.5, d = 0.72, h = 0.75, mat = MAT.laminate, drawers = true, worktop = true } = {}) {
  const g = new THREE.Group();
  if (worktop) g.userData.officeDesk = { width: w, depth: d, height: h };
  put(g, box(w, 0.045, d, mat), 0, h - 0.02, 0);
  put(g, box(w - 0.1, 0.5, 0.02, mat), 0, h - 0.28, -d / 2 + 0.06);
  const legMat = MAT.darkMetal;
  for (const sx of [-1, 1]) {
    put(g, box(0.05, h - 0.04, 0.05, legMat), sx * (w / 2 - 0.08), (h - 0.04) / 2, d / 2 - 0.08);
    put(g, box(0.05, h - 0.04, 0.05, legMat), sx * (w / 2 - 0.08), (h - 0.04) / 2, -d / 2 + 0.08);
  }
  if (drawers) {
    const cab = box(0.4, h - 0.14, d - 0.1, mat);
    put(g, cab, w / 2 - 0.28, (h - 0.14) / 2, 0);
    for (let i = 0; i < 3; i++) {
      put(g, box(0.34, 0.02, 0.02, MAT.darkMetal), w / 2 - 0.28, 0.24 + i * 0.19, d / 2 - 0.14);
    }
  }
  return g;
}

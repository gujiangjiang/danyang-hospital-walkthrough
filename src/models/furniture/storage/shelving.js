import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { put, box } from '../../../render/geometry/model-parts.js';

export function shelving({ w = 1.2, h = 1.9, d = 0.5, levels = 4, stockShelf } = {}) {
  const g = new THREE.Group();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    put(g, box(0.05, h, 0.05, MAT.aluminium), sx * (w / 2 - 0.03), h / 2, sz * (d / 2 - 0.03));
  }
  for (let i = 0; i < levels; i++) {
    const y = 0.15 + (i * (h - 0.2)) / (levels - 1);
    put(g, box(w, 0.03, d, MAT.aluminium), 0, y, 0);
    if (stockShelf) {
      stockShelf(g, i, y + .015);
      continue;
    }
    for (let k = 0; k < 3; k++) {
      if (Math.random() < 0.7) {
        const bw = 0.22 + Math.random() * 0.12;
        put(g, box(bw, 0.2, d - 0.14, MAT.laminate), -w / 2 + 0.2 + k * 0.38 + Math.random() * 0.05, y + 0.11, 0);
      }
    }
  }
  return g;
}

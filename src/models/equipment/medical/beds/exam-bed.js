import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { put, box } from '../../../../render/geometry/model-parts.js';

export function examBed({ width = .68, length = 1.90, upholstery } = {}) {
  const g = new THREE.Group();
  put(g, box(0.68, 0.1, 1.9, MAT.plasticWhite), 0, 0.68, 0);
  put(g, box(0.66, 0.12, 1.86, upholstery ?? MAT.bedSheet), 0, 0.79, 0);
  put(g, box(0.4, 0.08, 0.26, upholstery ?? MAT.bedSheet), 0, 0.87, -0.6);
  if (!upholstery) put(g, box(0.62, 0.06, 0.4, MAT.blanket), 0, 0.85, 0.55);
  for (const s of [-1, 1]) {
    put(g, box(0.04, 0.62, 0.04, MAT.chrome), s * 0.3, 0.34, -0.7);
    put(g, box(0.04, 0.62, 0.04, MAT.chrome), s * 0.3, 0.34, 0.7);
    for (const z of [-.7, .7]) put(g, box(.05, .035, .05, MAT.rubber), s * .3, .0175, z);
  }
  put(g, box(0.6, 0.05, 0.06, MAT.chrome), 0, 0.18, 0);
  g.scale.set(width / .68, 1, length / 1.90);
  return g;
}

import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { put, box, cyl } from '../../render/geometry/model-parts.js';

export function sanitizerStand() {
  const g = new THREE.Group();
  put(g, cyl(0.02, 1.1, MAT.steel, 8), 0, 0.55, 0);
  put(g, cyl(0.22, 0.03, MAT.steel, 16), 0, 0.02, 0);
  put(g, box(0.11, 0.2, 0.11, MAT.plasticWhite), 0, 1.16, 0);
  put(g, box(0.03, 0.05, 0.04, MAT.chrome), 0, 1.04, 0.06);
  return g;
}

import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { put, box } from '../../../render/geometry/model-parts.js';

export function sideChair({ color = MAT.fabricTeal } = {}) {
  const g = new THREE.Group();
  put(g, box(0.46, 0.06, 0.44, color), 0, 0.44, 0);
  put(g, box(0.46, 0.44, 0.06, color), 0, 0.66, -0.19);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    put(g, box(0.035, 0.44, 0.035, MAT.darkMetal), sx * 0.19, 0.22, sz * 0.17);
  }
  return g;
}

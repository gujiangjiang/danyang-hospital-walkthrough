import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { put, box } from '../../../render/geometry/model-parts.js';

export function cabinet({ w = 0.9, h = 1.85, d = 0.42, mat = MAT.laminate, doors = 2 } = {}) {
  const g = new THREE.Group();
  put(g, box(w, h, d, mat), 0, h / 2, 0);
  for (let i = 0; i < doors; i++) {
    const dw = w / doors - 0.02;
    put(g, box(dw, h - 0.06, 0.02, mat), -w / 2 + dw / 2 + 0.01 + i * (w / doors), h / 2, d / 2 + 0.01);
    put(g, box(0.02, 0.16, 0.03, MAT.darkMetal), -w / 2 + dw / 2 + 0.01 + i * (w / doors) + (i ? -dw / 2 + 0.04 : dw / 2 - 0.04), h / 2, d / 2 + 0.03);
  }
  return g;
}

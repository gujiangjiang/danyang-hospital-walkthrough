import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { put, cyl } from '../../../render/geometry/model-parts.js';

export function roundStool() {
  const g = new THREE.Group();
  put(g, cyl(.175, .06, MAT.fabricTeal, 24), 0, .45, 0);
  for (const x of [-.092, .092]) for (const z of [-.092, .092]) {
    put(g, cyl(.014, .42, MAT.steel, 12), x, .21, z);
  }
  return g;
}

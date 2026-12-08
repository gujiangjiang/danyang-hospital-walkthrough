import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { box, put } from '../../render/geometry/model-parts.js';

export function binPair() {
  const group = new THREE.Group();
  put(group, box(0.3, 0.5, 0.3, MAT.yellow), -0.2, 0.25, 0);
  put(group, box(0.3, 0.5, 0.3, MAT.darkMetal), 0.2, 0.25, 0);
  put(group, box(0.32, 0.04, 0.32, MAT.yellow), -0.2, 0.52, 0);
  put(group, box(0.32, 0.04, 0.32, MAT.darkMetal), 0.2, 0.52, 0);
  return group;
}

import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { block } from '../../../../render/geometry/mesh-primitives.js';
import { rounded } from '../../../../render/geometry/component-primitives.js';

export function injectionArmrest() {
  const group = new THREE.Group();
  for (const x of [-.135, .135]) {
    for (const z of [-.155, .155]) {
      block(group, MAT.steel, x, .36, z, .028, .72, .028);
      block(group, MAT.rubber, x, .012, z, .038, .024, .038);
    }
    block(group, MAT.steel, x, .065, 0, .026, .026, .32);
  }
  block(group, MAT.steel, 0, .72, 0, .29, .035, .35);
  rounded(group, MAT.fabricTeal, 0, .772, 0, .24, .075, .40, .020);
  block(group, MAT.steel, .181, .535, 0, .12, .028, .27);
  rounded(group, MAT.steel, .20, .557, 0, .24, .026, .30, .012);
  for (const z of [-.143, .143]) block(group, MAT.steel, .20, .575, z, .24, .018, .014);
  for (const x of [.087, .313]) block(group, MAT.steel, x, .575, 0, .014, .018, .28);
  return group;
}

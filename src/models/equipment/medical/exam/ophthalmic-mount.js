import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { put, box, cushion, cyl } from '../../../../render/geometry/model-parts.js';

export function opticalStand() {
  const g = new THREE.Group();
  put(g, box(.53, .045, .54, MAT.plasticWhite), 0, .755, 0);
  put(g, box(.23, .67, .29, MAT.plasticGrey), 0, .378, -.028);
  put(g, box(.47, .055, .46, MAT.darkMetal), 0, .058, 0);
  put(g, box(.43, .035, .42, MAT.rubber), 0, .0175, 0);
  return g;
}

export function opticalHeadrest(g, z, low, high) {
  for (const s of [-1, 1]) put(g, cyl(.013, high - .80, MAT.chrome, 12), s * .146, (high + .80) / 2, z);
  put(g, cushion(.203, .035, .095, .013, MAT.plasticWhite), 0, low, z);
  put(g, cushion(.314, .043, .068, .017, MAT.plasticWhite), 0, high, z);
}

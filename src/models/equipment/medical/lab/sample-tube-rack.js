import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { put, box, cyl } from '../../../../render/geometry/model-parts.js';

export function sampleTubeRack() {
  const g = new THREE.Group();
  g.name = '样本试管架';
  put(g, box(.22, .025, .108, MAT.plasticGrey), 0, .0125, 0);
  put(g, box(.22, .018, .103, MAT.plasticDark), 0, .049, 0);
  const tubeMaterial = MAT.glass;
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * .040;
    put(g, cyl(.012, .096, tubeMaterial, 10), x, .064, 0);
    put(g, cyl(.015, .021, i % 2 ? MAT.blueAccent : MAT.red, 10), x, .112, 0);
  }
  return g;
}

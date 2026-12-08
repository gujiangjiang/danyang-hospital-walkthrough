import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { put, box, cyl } from '../../../../render/geometry/model-parts.js';

export function supplyTrolley() {
  const g = new THREE.Group();
  g.userData.supplyTrolley = true;
  put(g, box(0.7, 0.06, 0.5, MAT.plasticWhite), 0, 0.8, 0);
  put(g, box(0.66, 0.3, 0.46, MAT.plasticGrey), 0, 0.62, 0);
  // Four continuous posts carry the cabinet and worktop down to the caster
  // stems. The old centre stub left all four wheels detached from the body.
  put(g, box(.62, .035, .44, MAT.steel), 0, .23, 0);
  for (let i = 0; i < 3; i++) put(g, box(0.2, 0.16, 0.3, [MAT.bedSheet, MAT.plasticWhite, MAT.fabricTeal][i]), -0.2 + i * 0.2, 0.9, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * .28, z = sz * .20;
    put(g, cyl(.016, .65, MAT.chrome, 12), x, .465, z);
    put(g, cyl(.019, .06, MAT.steel, 12), x, .12, z);
    for (const side of [-1, 1]) put(g, box(.009, .075, .05, MAT.steel), x + side * .024, .08, z);
    const axle = cyl(.009, .066, MAT.chrome, 10);
    axle.rotation.z = Math.PI / 2;
    put(g, axle, x, .05, z);
    const w = cyl(0.05, 0.03, MAT.rubber, 12);
    w.rotation.z = Math.PI / 2;
    put(g, w, x, .05, z);
  }
  return g;
}

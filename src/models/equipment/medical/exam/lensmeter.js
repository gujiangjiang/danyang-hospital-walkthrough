import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { put, box, cushion, cyl } from '../../../../render/geometry/model-parts.js';

export function lensmeter() {
  const g = new THREE.Group();
  put(g, cushion(.236, .055, .236, .021, MAT.plasticGrey), 0, .028, 0);
  put(g, cushion(.198, .34, .158, .023, MAT.plasticWhite), 0, .215, -.028);
  put(g, box(.153, .115, .024, MAT.plasticDark), 0, .292, .059);
  put(g, box(.125, .084, .008, MAT.screen), 0, .294, .075);
  put(g, box(.15, .017, .07, MAT.chrome), 0, .102, .082);
  put(g, cyl(.024, .065, MAT.darkMetal), 0, .149, .071);
  put(g, cyl(.032, .016, MAT.plasticGrey), 0, .185, .071);
  return g;
}

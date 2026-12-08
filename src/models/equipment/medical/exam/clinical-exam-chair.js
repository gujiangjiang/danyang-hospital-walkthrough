import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { put, box, cushion, cyl } from '../../../../render/geometry/model-parts.js';

export function clinicalExamChair() {
  const g = new THREE.Group();
  put(g, cushion(.62, .075, .66, .035, MAT.plasticGrey), 0, .064, 0);
  put(g, box(.56, .032, .60, MAT.rubber), 0, .016, 0);
  put(g, cyl(.115, .46, MAT.steel, 20), 0, .29, 0);
  put(g, cushion(.55, .12, .52, .045, MAT.corianBlue), 0, .59, 0);
  put(g, cushion(.53, .66, .13, .045, MAT.corianBlue), 0, .945, -.26).rotation.x = -.13;
  put(g, box(.055, .22, .052, MAT.chrome), 0, 1.26, -.31);
  put(g, cushion(.30, .16, .105, .038, MAT.corianBlue), 0, 1.38, -.29);
  put(g, box(.051, .44, .051, MAT.chrome), 0, .325, .287).rotation.x = -.35;
  put(g, cushion(.46, .040, .228, .016, MAT.darkMetal), 0, .16, .407);
  for (const s of [-1, 1]) {
    put(g, box(.038, .23, .045, MAT.chrome), s * .327, .70, -.018);
    put(g, cushion(.093, .065, .39, .026, MAT.plasticDark), s * .327, .826, .013);
  }
  return g;
}

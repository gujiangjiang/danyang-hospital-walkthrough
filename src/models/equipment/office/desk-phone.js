import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { finishEquipment } from '../../../render/geometry/finish-model.js';
import { put, box } from '../../../render/geometry/model-parts.js';

// Same base, left-hand receiver and display as the original cashier telephone.
export function deskPhone({ id = '' } = {}) {
  const g = new THREE.Group(); g.name = '固定电话机'; g.userData.deskPhone = { id };
  put(g, box(.16, .038, .18, MAT.plasticDark), 0, .019, 0);
  put(g, box(.042, .048, .19, MAT.plasticDark), -.047, .042, 0);
  put(g, box(.068, .013, .043, MAT.screen), .021, .039, -.045);
  for (let row = 0; row < 4; row++) for (let col = 0; col < 3; col++)
    put(g, box(.012, .005, .013, MAT.plasticGrey), .021 + (col - 1) * .019, .0405, -.005 + row * .020);
  return finishEquipment(g);
}

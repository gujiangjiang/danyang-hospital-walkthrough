import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { finishEquipment } from '../../../render/geometry/finish-model.js';
import { put, box } from '../../../render/geometry/model-parts.js';

export function multifunctionPrinter({ id = 'shared-office', placement = 'cabinet' } = {}) {
  const g = new THREE.Group();
  g.name = '共用打印复印一体机';
  g.userData.desktopPrinter = { id, placement };
  put(g, box(.52, .22, .34, MAT.plasticWhite), 0, .11, 0);
  put(g, box(.53, .045, .35, MAT.plasticGrey), 0, .245, 0);
  put(g, box(.48, .035, .30, MAT.plasticWhite), 0, .285, -.015);
  put(g, box(.36, .035, .015, MAT.plasticDark), -.035, .15, .176);
  put(g, box(.34, .008, .105, MAT.plasticWhite), -.035, .14, .13);
  put(g, box(.40, .007, .012, MAT.plasticGrey), 0, .064, .174);
  put(g, box(.09, .012, .065, MAT.screen), .17, .276, .106);
  for (const x of [.14, .17, .20]) put(g, box(.012, .006, .012, MAT.plasticDark), x, .278, .151);
  return finishEquipment(g);
}

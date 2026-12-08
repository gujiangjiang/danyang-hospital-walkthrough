import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { put, box, cushion, cyl } from '../../../../render/geometry/model-parts.js';

export function gynecologyBed() {
  const g = new THREE.Group();
  const back = new THREE.Group();
  put(back, cushion(.68, .13, .94, .045, MAT.corianBlue), 0, 0, 0);
  put(back, cushion(.43, .080, .24, .03, MAT.bedSheet), 0, .085, -.30);
  back.rotation.x = .22;
  put(g, back, 0, .87, -.44);
  put(g, box(.70, .13, .51, MAT.plasticWhite), 0, .67, .17);
  put(g, cushion(.68, .105, .40, .045, MAT.corianBlue), 0, .788, .085);
  const tray = put(g, box(.39, .048, .29, MAT.steel), 0, .61, .52);
  tray.rotation.x = .08;
  put(g, cyl(.13, .58, MAT.steel, 18), 0, .31, .04);
  put(g, box(.58, .10, .72, MAT.darkMetal), 0, .08, .04);
  put(g, box(.54, .035, .68, MAT.rubber), 0, .0175, .04);
  for (const s of [-1, 1]) {
    put(g, box(.045, .58, .045, MAT.chrome), s * .30, .34, -.67);
    put(g, box(.055, .055, .055, MAT.rubber), s * .30, .0275, -.67);
    put(g, box(.128, .105, .21, MAT.corianBlue), s * .252, .79, .365);
    const arm = put(g, box(.040, .43, .040, MAT.chrome), s * .365, .850, .56);
    arm.rotation.z = -s * .29;
    put(g, box(.036, .036, .34, MAT.chrome), s * .423, .999, .68);
    const knee = put(g, cushion(.225, .078, .285, .037, MAT.plasticDark), s * .424, 1.07, .74);
    knee.rotation.z = -s * .22;
    knee.rotation.y = -s * .20;
    put(g, box(.018, .027, .285, MAT.steel), s * .488, 1.125, .74).rotation.y = -s * .20;
  }
  return g;
}

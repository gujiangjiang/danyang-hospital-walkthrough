import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { put, box, cushion, cyl } from '../../render/geometry/model-parts.js';

export function squatToilet({ cubicle = false } = {}) {
  const g = new THREE.Group();
  g.name = '蹲式厕位';
  put(g, box(.54, .045, .72, MAT.plasticWhite), 0, .025, 0);
  put(g, cushion(.24, .015, .48, .10, MAT.plasticDark), 0, .050, .015);
  for (const side of [-1, 1]) {
    put(g, box(.11, .018, .52, MAT.plasticWhite), side * .205, .056, .02);
    for (let i = 0; i < 8; i++) put(g, box(.09, .006, .012, MAT.plasticGrey), side * .205, .067, -.19 + i * .059);
  }
  put(g, cyl(.018, .79, MAT.chrome, 10), 0, .43, -.33);
  put(g, box(.12, .08, .06, MAT.chrome), 0, .85, -.33);
  if (cubicle) {
    for (const side of [-1, 1]) {
      put(g, box(.025, 1.83, 1.21, MAT.laminate), side * .465, 1.04, 0);
      put(g, cyl(.018, .14, MAT.aluminium, 8), side * .465, .08, .49);
    }
    const hinge = new THREE.Group();
    hinge.position.set(-.45, 0, .59); hinge.rotation.y = .72; g.add(hinge);
    put(hinge, box(.85, 1.78, .025, MAT.laminate), .425, 1.04, 0);
    put(hinge, box(.035, .10, .04, MAT.chrome), .77, 1.02, .035);
  }
  return g;
}

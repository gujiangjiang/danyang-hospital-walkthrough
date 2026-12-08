import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { put, box, cushion, cyl } from '../../render/geometry/model-parts.js';

export function urinal() {
  const g = new THREE.Group();
  g.name = '壁挂小便器';
  g.userData.fixtureMount = 'wall';
  put(g, cushion(.32, .64, .18, .065, MAT.plasticWhite), 0, .78, -.07);
  put(g, cushion(.29, .10, .30, .04, MAT.plasticWhite), 0, .47, .015);
  put(g, box(.20, .40, .035, MAT.plasticDark), 0, .75, .025);
  put(g, box(.035, .035, .025, MAT.chrome), 0, 1.16, -.12);
  put(g, cyl(.018, .22, MAT.chrome, 8), 0, .29, -.07);
  put(g, box(.018, .72, .34, MAT.laminate), -.22, .85, -.015);
  return g;
}

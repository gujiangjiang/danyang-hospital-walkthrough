import { MAT } from '../../../../render/materials/palette.js';
import { put, box, cyl } from '../../../../render/geometry/model-parts.js';
import { opticalStand, opticalHeadrest } from './ophthalmic-mount.js';

export function slitLamp() {
  const g = opticalStand();
  opticalHeadrest(g, .195, 1.00, 1.335);
  put(g, box(.38, .067, .29, MAT.plasticGrey), 0, .814, -.047);
  put(g, cyl(.048, .22, MAT.chrome), 0, .973, -.119);
  put(g, box(.245, .111, .13, MAT.plasticWhite), 0, 1.10, -.122);
  for (const x of [-.054, .054]) {
    put(g, cyl(.033, .093, MAT.darkMetal), x, 1.136, -.204).rotation.x = Math.PI / 2;
  }
  put(g, box(.045, .055, .188, MAT.steel), .112, .873, .011);
  put(g, cyl(.034, .28, MAT.plasticGrey), .112, 1.027, .064);
  put(g, box(.093, .09, .072, MAT.plasticWhite), .085, 1.163, .064);
  put(g, box(.009, .045, .016, MAT.lightWarm), .033, 1.164, .078);
  put(g, cyl(.014, .07, MAT.darkMetal), -.13, .87, -.179).rotation.x = -.30;
  return g;
}

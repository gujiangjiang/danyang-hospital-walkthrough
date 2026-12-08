import { MAT } from '../../../../render/materials/palette.js';
import { put, box, cushion, cyl } from '../../../../render/geometry/model-parts.js';
import { opticalStand, opticalHeadrest } from './ophthalmic-mount.js';

export function autorefractor() {
  const g = opticalStand();
  opticalHeadrest(g, .195, 1.03, 1.36);
  put(g, cushion(.34, .082, .34, .026, MAT.plasticGrey), 0, .826, -.025);
  put(g, cushion(.32, .345, .275, .045, MAT.plasticWhite), 0, 1.04, -.058);
  put(g, cyl(.048, .055, MAT.darkMetal), 0, 1.145, .098).rotation.x = Math.PI / 2;
  put(g, cyl(.026, .021, MAT.screen), 0, 1.145, .132).rotation.x = Math.PI / 2;
  put(g, box(.18, .125, .022, MAT.plasticDark), 0, 1.078, -.205);
  put(g, box(.15, .092, .008, MAT.screen), 0, 1.080, -.220);
  return g;
}

import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { put, cushion, cyl } from '../../../../render/geometry/model-parts.js';
import { addCriticalCareBeam } from './critical-care-beam.js';

export function resuscitationPendant(ceiling, bedNumber, { beamForward = 0 } = {}) {
  const g = new THREE.Group();
  const beamY = ceiling - .69, beamZ = -.80 + beamForward;
  const mountX = -.37, mountZ = -.57;
  g.name = `抢救床 ${bedNumber} · 吊塔与心电监护`;
  g.userData.ceilingAttachment = 'medical';
  g.userData.resuscitationPendant = { bedNumber, beamZ };
  put(g, cyl(.133, .075, MAT.plasticWhite, 24), mountX, ceiling - .035, mountZ);
  put(g, cyl(.073, .31, MAT.aluminium), mountX, ceiling - .18, mountZ);
  put(g, cushion(.64, .14, .203, .05, MAT.plasticWhite), -.10, ceiling - .30, mountZ);
  put(g, cyl(.117, .14, MAT.plasticGrey), .19, ceiling - .33, mountZ);
  const returnArm = put(g, cushion(.49, .12, .17, .041, MAT.plasticWhite), .28, ceiling - .422, (mountZ + beamZ) / 2);
  returnArm.rotation.y = .78;
  put(g, cyl(.081, .21, MAT.aluminium), .43, beamY + .16, beamZ);

  addCriticalCareBeam(g, 'resuscitation', beamY, beamZ, `抢救床旁 ${bedNumber}`);
  return g;
}

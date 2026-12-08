import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { signMaterial } from '../../../../render/screens/label-texture.js';
import { put, box, cushion, cyl } from '../../../../render/geometry/model-parts.js';
import { addCriticalCareBranches } from './critical-care-branches.js';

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

  put(g, cushion(1.62, .20, .233, .058, MAT.plasticWhite), .01, beamY, beamZ);
  put(g, cushion(1.44, .102, .012, .005, MAT.plasticGrey), .01, beamY, beamZ + .119);
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(.43, .071), signMaterial(
    `抢救床旁 ${bedNumber}`, '', { w: 768, h: 128, bg: '#963f34', fg: '#fff7e9', accent: '#c67e6b' }));
  put(g, plaque, .26, beamY + .001, beamZ + .129);
  put(g, box(1.23, .011, .036, MAT.ledBlue), 0, beamY - .104, beamZ + .028);

  addCriticalCareBranches(g, beamY - .10, beamZ, -.62, .63);
  return g;
}

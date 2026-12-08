import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { signMaterial } from '../../../../render/screens/label-texture.js';
import { component, finishEquipment } from '../../../../render/geometry/finish-model.js';
import { cylinder, rounded } from '../../../../render/geometry/component-primitives.js';
import { addCriticalCareBranches } from './critical-care-branches.js';

export function eicuPendant(ceiling, number) {
  const g = new THREE.Group(), beamY = ceiling - .49, beamZ = -.84;
  g.name = `EICU ${number} · 双端悬吊桥式吊梁`;
  g.userData.ceilingAttachment = 'medical';
  g.userData.eicuPendant = { number, suspensionPoints: 2, terminals: 2 };
  for (const x of [-.66, .66]) {
    const mount = new THREE.Group();
    cylinder(mount, MAT.plasticWhite, 0, ceiling - .033, beamZ, .145, .066);
    cylinder(mount, MAT.aluminium, 0, (ceiling + beamY) / 2, beamZ, .037, ceiling - beamY - .09);
    cylinder(mount, MAT.plasticWhite, 0, beamY + .105, beamZ, .072, .075);
    mount.position.x = x; g.add(mount); component(mount, '吊顶双端悬挂座', 'eicuSuspension');
  }
  rounded(g, MAT.plasticWhite, 0, beamY, beamZ, 1.88, .20, .27, .055);
  rounded(g, MAT.aluminium, 0, beamY - .10, beamZ, 1.70, .035, .19, .014);
  rounded(g, MAT.plasticGrey, 0, beamY + .004, beamZ + .137, 1.72, .09, .012, .005);
  const badge = signMaterial(`EICU ${String(number).padStart(2, '0')} 床`, '', {
    w: 540, h: 128, bg: '#2d6848', fg: '#ffffff', accent: '#82ae92',
  });
  const label = new THREE.Mesh(new THREE.PlaneGeometry(.30, .071), badge);
  label.position.set(0, beamY, beamZ + .146); g.add(label);
  rounded(g, MAT.lightPanel, 0, beamY - .116, beamZ + .045, 1.52, .008, .028, .003);
  addCriticalCareBranches(g, beamY - .118, beamZ, -.66, .66);
  return finishEquipment(g);
}

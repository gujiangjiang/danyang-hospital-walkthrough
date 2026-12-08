import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { component, finishEquipment } from '../../../../render/geometry/finish-model.js';
import { cylinder } from '../../../../render/geometry/component-primitives.js';
import { addCriticalCareBeam } from './critical-care-beam.js';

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
  addCriticalCareBeam(g, 'eicu', beamY, beamZ, `EICU ${String(number).padStart(2, '0')} 床`);
  return finishEquipment(g);
}

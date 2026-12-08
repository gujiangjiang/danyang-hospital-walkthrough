import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { component, finishEquipment } from '../../../../render/geometry/finish-model.js';
import { cylinder, link } from '../../../../render/geometry/component-primitives.js';
import { infusionPump } from '../infusion/infusion-pump.js';
import { patientMonitor } from '../monitoring/patient-monitor.js';
import { ventilator } from '../surgery/ventilator.js';
import { pendantServiceColumn, pendantTray } from './bedside-pendant-parts.js';
import { pivot } from './pivot.js';

export function recoveryPendant(ceiling, number) {
  const root = new THREE.Group(), axisZ = -.85, dropZ = -.66;
  root.name = `恢复区 · ${number}床双臂吊塔`;
  root.userData.ceilingAttachment = 'medical';
  root.userData.recovery = { role: 'pendant', number };
  cylinder(root, MAT.plasticWhite, 0, ceiling - .04, axisZ, .135, .08);
  cylinder(root, MAT.aluminium, 0, ceiling - .22, axisZ, .047, .32);

  // From the foot of the bed, the left and right arms pivot at different heights.
  for (const [side, x, swingY] of [[-1, -.41, ceiling - .37], [1, .48, ceiling - .21]]) {
    const arm = new THREE.Group(), left = side === -1;
    const shoulder = [-x, swingY, axisZ - dropZ], elbow = [0, swingY, -.80 - dropZ];
    const dropY = swingY - .05, drop = [0, dropY, 0], columnTop = 2.11;
    pivot(arm, shoulder, .087, .12);
    link(arm, shoulder, elbow, .093, .105);
    pivot(arm, elbow, .068, .098);
    link(arm, elbow, drop, .078, .089);
    cylinder(arm, MAT.plasticWhite, 0, (dropY + columnTop) / 2, 0, .040, dropY - columnTop);
    cylinder(arm, MAT.plasticDark, 0, columnTop + .022, 0, .058, .043);

    arm.add(pendantServiceColumn({ side, width: .184, depth: .182, bottom: 1.07, top: columnTop,
      frontSockets: left ? [1.996, 1.455, 1.350] : [2.030, 1.468, 1.263] }));
    const tray = { width: left ? .43 : .40, depth: .315, supports: [-.050, .050] };
    if (left) {
      const breathing = ventilator({ mount: 'shelf', showCircuit: false });
      breathing.scale.setScalar(.87);
      arm.add(pendantTray('输液泵托盘', { ...tray, y: 1.17, device: infusionPump() }),
        pendantTray('呼吸机托盘', { ...tray, y: 1.61, device: breathing }));
    } else {
      const monitor = patientMonitor({ mount: 'shelf' });
      monitor.name = '监护仪';
      monitor.scale.setScalar(.92);
      monitor.position.y = .21 * monitor.scale.y;
      arm.add(pendantTray('备用置物工作台', { ...tray, y: 1.16 }),
        pendantTray('监护仪托盘', { ...tray, y: 1.69, device: monitor }));
    }
    arm.position.set(x, 0, dropZ);
    root.add(component(arm, left ? '呼吸机短臂' : '监护仪短臂', 'recoveryArm'));
  }
  return finishEquipment(root);
}

import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { signMaterial } from '../../../../render/screens/label-texture.js';
import { component, finishEquipment } from '../../../../render/geometry/finish-model.js';
import { cylinder, link, rounded, tube } from '../../../../render/geometry/component-primitives.js';
import { panelMaterial } from '../../../../render/screens/equipment-panel.js';
import { screen } from '../../../displays/equipment-screen.js';
import { patientMonitor } from '../monitoring/patient-monitor.js';
import { ventilator } from '../surgery/ventilator.js';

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
  for (const side of [-1, 1]) {
    const terminal = new THREE.Group(), x = side * .66;
    cylinder(terminal, MAT.aluminium, 0, (beamY + 1.66) / 2, beamZ, .034, beamY - 1.66);
    rounded(terminal, MAT.plasticWhite, 0, 1.62, beamZ, .19, .65, .18, .033);
    rounded(terminal, MAT.aluminium, 0, 1.59, beamZ + .10, .065, .58, .018, .005);
    for (const [i, material] of [MAT.greenAccent, MAT.blueAccent, MAT.yellow].entries()) {
      cylinder(terminal, material, -.047, 1.80 - i * .12, beamZ + .103, .024, .019, 'z', 16);
      cylinder(terminal, MAT.plasticDark, -.047, 1.80 - i * .12, beamZ + .115, .010, .01, 'z', 12);
    }
    for (const y of [1.41, 1.54, 1.67]) {
      rounded(terminal, MAT.plasticWhite, .055, y, beamZ + .102, .046, .075, .024, .008);
      for (const dx of [-.008, .008]) rounded(terminal, MAT.plasticDark, .055 + dx, y, beamZ + .117, .003, .015, .003, .001);
    }
    for (const y of [1.16, 1.37]) {
      link(terminal, [0,y-.025,beamZ], [0,y-.025,beamZ+.19], .045, .045, MAT.aluminium);
      rounded(terminal, MAT.plasticWhite, 0, y, beamZ + .12, .32, .045, .29, .023);
      tube(terminal, [[-.14,y+.03,beamZ+.23],[-.14,y+.07,beamZ+.23],[.14,y+.07,beamZ+.23],[.14,y+.03,beamZ+.23]], .009, MAT.aluminium);
    }
    if (side === 1) {
      const arm = new THREE.Group();
      link(arm, [0,1.77,beamZ+.07], [-.06,1.77,beamZ+.25], .04,.04,MAT.aluminium);
      const monitor = patientMonitor({ mount: 'arm' }); monitor.position.set(-.035,1.80,beamZ+.27); arm.add(monitor);
      terminal.add(arm); component(arm, '监护终端与屏幕后承托臂', 'eicuMonitor');
      rounded(terminal, MAT.plasticWhite, 0, 1.46, beamZ+.16, .22,.12,.16,.018);
      screen(terminal, 0, 1.465, beamZ+.25, .15,.06, panelMaterial('PUMP', ['06.0'], { dark:true }), '输注泵显示');
    } else {
      const jar = new THREE.Group();
      cylinder(jar, MAT.glassFrost, 0, 1.57, beamZ+.15, .049,.17);
      cylinder(jar, MAT.blueAccent, 0, 1.665, beamZ+.15, .054,.025);
      tube(jar, [[0,1.66,beamZ+.15],[.07,1.74,beamZ+.19],[.08,1.83,beamZ+.12],[0,1.86,beamZ+.11]], .006,MAT.plasticGrey);
      terminal.add(jar); component(jar,'负压吸引瓶与连接管','eicuSuction');

      // Mount on the inward face of the wet terminal, beside its outlets and trays.
      const trayX = .32, trayY = 1.51, trayZ = beamZ + .17, scale = .84;
      const support = link(terminal, [.065, trayY - .035, beamZ],
        [trayX, trayY - .035, trayZ], .051, .075, MAT.aluminium);
      component(support, '呼吸机托架');
      const breathing = ventilator({ mount: 'arm' });
      breathing.scale.setScalar(scale);
      breathing.position.set(trayX, trayY - .98 * scale, trayZ - .05 * scale);
      terminal.add(finishEquipment(breathing));
    }
    terminal.position.x = x; g.add(terminal); component(terminal, '干湿分置床旁终端', 'eicuTerminal');
  }
  return finishEquipment(g);
}

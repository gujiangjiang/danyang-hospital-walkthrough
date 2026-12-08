import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { block } from '../../../../render/geometry/mesh-primitives.js';
import { cylinder, rounded, tube } from '../../../../render/geometry/component-primitives.js';
import { panelMaterial } from '../../../../render/screens/equipment-panel.js';
import { screen } from '../../../displays/equipment-screen.js';
import { sign } from '../../../signage/framed-sign.js';
import { part } from '../mark-part.js';

export function hotWaterStation() {
  const g = new THREE.Group();
  g.userData.hotWaterStation = { taps: 2, dripSlots: 15, simulatedDisplay: true };
  rounded(g, MAT.steel, 0, .42, -.015, .86, .76, .56, .018);
  for (const x of [-.211, .211]) {
    block(g, MAT.aluminium, x, .43, .271, .412, .68, .018);
    block(g, MAT.darkMetal, x + (x < 0 ? .16 : -.16), .58, .292, .015, .13, .024);
  }
  block(g, MAT.darkMetal, 0, .046, -.015, .79, .085, .49);
  rounded(g, MAT.steel, 0, 1.27, -.16, .86, .82, .25, .016);
  rounded(g, MAT.darkMetal, 0, 1.455, -.026, .79, .36, .023, .014);
  screen(g, 0, 1.49, -.006, .45, .19,
    panelMaterial('温热饮水', ['热水 98°C', '温开水 45°C'], { color: '#73ded0' }), '饮水器温度示意屏');
  sign(g, 0, 1.645, -.023, 0, .56, .058, '温热直饮水机', '', { theme: 'clinical' });
  for (const [x, hot] of [[-.21, true], [.21, false]]) {
    const tap = part(g, hot ? '热水出水龙头' : '温水出水龙头', 'waterTap');
    cylinder(tap, MAT.chrome, 0, 1.16, .024, .025, .11, 'z');
    tube(tap, [[0, 1.16, .075], [0, 1.16, .14], [0, 1.13, .19], [0, 1.09, .19]], .014, MAT.chrome);
    block(tap, hot ? MAT.red : MAT.blueAccent, 0, 1.215, .074, .075, .022, .034);
    tap.position.x = x;
    sign(g, x, 1.27, -.021, 0, .16, .06, hot ? '热水' : '温水', '', { theme: hot ? 'emergency' : 'clinical' });
  }
  // A rim and separated bars leave genuine drain slots beneath the taps.
  const tray = part(g, '可拆沥水盘与条缝格栅', 'dripTray');
  block(tray, MAT.darkMetal, 0, .831, .081, .78, .018, .40);
  for (const s of [-1, 1]) {
    block(tray, MAT.chrome, s * .39, .852, .081, .018, .038, .42);
    block(tray, MAT.chrome, 0, .852, .081 + s * .20, .78, .038, .018);
  }
  for (let i = 0; i < 16; i++) block(tray, MAT.steel, -.36 + i * .048, .857, .081, .020, .014, .37);
  sign(g, 0, .71, .291, 0, .54, .10, '小心热水 · 防止烫伤', '', { theme: 'emergency' });
  tube(g, [[-.36, 1.04, -.275], [-.36, .70, -.29], [-.33, .15, -.29]], .010, MAT.plasticGrey);
  tube(g, [[.35, 1.05, -.275], [.36, .64, -.29], [.33, .12, -.29]], .008, MAT.plasticDark);
  return g;
}

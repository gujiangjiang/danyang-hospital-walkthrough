import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { cylinder, link, rounded, tube } from '../../../../render/geometry/component-primitives.js';
import { panelMaterial } from '../../../../render/screens/equipment-panel.js';
import { screen } from '../../../displays/equipment-screen.js';
import { wheels } from '../../mobility/caster-base.js';

export function ventilator({ mount = 'cart', showCircuit = true } = {}) {
  const g = new THREE.Group(); g.name = '呼吸机';
  const shelf = mount === 'shelf';
  if (mount === 'cart') {
    rounded(g, MAT.plasticGrey, 0, .13, 0, .48, .065, .45);
    wheels(g, .38, .34, .04);
  }
  const bodyY = shelf ? .198 : 1.22, bodyZ = shelf ? -.026 : 0;
  rounded(g, MAT.plasticWhite, 0, bodyY, bodyZ, .44, .30, .22);
  screen(g, 0, bodyY + .02, bodyZ + .118, .35, .21,
    panelMaterial('呼吸支持', ['压力 / 流速 / 容量', '待机   回路自检']), '呼吸机 · 控制屏');
  if (shelf) {
    rounded(g, MAT.plasticGrey, 0, .026, .018, .40, .052, .29, .014);
    if (showCircuit) {
      cylinder(g, MAT.glass, .164, .111, .105, .037, .124);
      tube(g, [[.150, .228, .075], [.204, .203, .132], [.209, .139, .142], [.174, .119, .115]], .012, MAT.plasticGrey);
    }
    return g;
  }
  link(g, [0, mount === 'cart' ? .15 : .98, 0], [0, 1.18, 0], .055, .07, MAT.aluminium);
  rounded(g, MAT.plasticGrey, 0, .98, .05, .38, .045, .30);
  tube(g, [[.17, 1.10, .10], [.26, 1.05, .20], [.27, .64, .16], [.16, .57, .09]], .018, MAT.plasticGrey);
  cylinder(g, MAT.glass, .15, .88, .06, .043, .12);
  return g;
}

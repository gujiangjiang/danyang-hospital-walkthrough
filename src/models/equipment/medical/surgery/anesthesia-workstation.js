import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { block } from '../../../../render/geometry/mesh-primitives.js';
import { cylinder, rounded, tube } from '../../../../render/geometry/component-primitives.js';
import { panelMaterial } from '../../../../render/screens/equipment-panel.js';
import { screen } from '../../../displays/equipment-screen.js';
import { wheels } from '../../mobility/caster-base.js';
import { surgicalVitalsMaterial } from '../../../../render/screens/surgical-vitals.js';

export function anesthesiaWorkstation() {
  const g = new THREE.Group(); g.name = '麻醉工作站';
  rounded(g, MAT.plasticGrey, 0, .15, 0, .78, .13, .70, .045); wheels(g, .65, .56);
  rounded(g, MAT.plasticWhite, 0, .55, -.03, .66, .71, .57, .045);
  for (let i = 0; i < 3; i++) {
    rounded(g, MAT.plasticGrey, -.02, .31 + i * .18, .265, .57, .16, .035, .015);
    block(g, MAT.aluminium, -.02, .33 + i * .18, .289, .24, .016, .021);
  }
  rounded(g, MAT.plasticWhite, 0, .965, .025, .80, .055, .69, .025);
  block(g, MAT.aluminium, 0, 1.165, -.20, .056, .40, .06);
  screen(g, 0, 1.38, -.155, .57, .35, surgicalVitalsMaterial(), '麻醉工作站 · 生命体征屏');
  const ventilator = screen(g, -.085, .79, .294, .31, .17,
    panelMaterial('呼吸参数', ['波形监测', '回路已连接']), '麻醉工作站 · 呼吸模块');
  ventilator.userData.anesthesiaVentilator = true;
  for (let i = 0; i < 3; i++) {
    const x = -.235 + i * .18;
    rounded(g, MAT.plasticGrey, x, 1.055, .07, .14, .16, .18, .018);
    cylinder(g, [MAT.greenAccent, MAT.blueAccent, MAT.orange][i], x, 1.14, .07, .037, .035);
    block(g, MAT.plasticWhite, x, 1.06, .165, .08, .05, .005);
  }
  cylinder(g, MAT.plasticWhite, .36, .72, .01, .082, .22);
  cylinder(g, MAT.plasticGrey, .36, .85, .01, .088, .045);
  tube(g, [[.35, .88, .04], [.51, 1.04, .16], [.52, .86, .30], [.37, .68, .29]], .021, MAT.plasticGrey);
  tube(g, [[.37, .89, .09], [.57, 1.02, .15], [.58, .79, .27], [.41, .66, .28]], .016, MAT.plasticWhite);
  const bag = new THREE.Mesh(new THREE.SphereGeometry(.065, 18, 12), MAT.fabricTeal);
  bag.scale.set(1, 1.9, .75); bag.position.set(-.37, .80, .14); g.add(bag);
  tube(g, [[-.37, .92, .14], [-.37, 1.01, .14], [-.24, 1.03, .10]], .012, MAT.plasticGrey);
  return g;
}

import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { block } from '../../../../render/geometry/mesh-primitives.js';
import { component } from '../../../../render/geometry/finish-model.js';
import { cylinder, link, rounded, tube } from '../../../../render/geometry/component-primitives.js';
import { pivot } from './pivot.js';
import { screen } from '../../../displays/equipment-screen.js';
import { surgicalVitalsMaterial } from '../../../../render/screens/surgical-vitals.js';
import { suctionBottles } from '../surgery/suction-bottles.js';

export function medicalPendant(ceiling, { monitor = true, suction = true } = {}) {
  const g = new THREE.Group(); g.name = '双臂医用供气吊塔';
  g.userData.ceilingAttachment = 'medical';
  const top = [-.70, ceiling - .04, -.45], a = [-.70, ceiling - .28, -.45];
  const b = [-.13, ceiling - .28, -.45], c = [0, ceiling - .42, 0];
  rounded(g, MAT.plasticWhite, ...top, .40, .075, .40, .035);
  link(g, top, a, .10, .12); pivot(g, a, .09, .17);
  component(link(g, a, b, .14, .18), '吊塔 · 第一回转臂'); pivot(g, b, .095, .17);
  component(link(g, b, c, .13, .16), '吊塔 · 第二回转臂'); pivot(g, c, .080, .16);
  component(link(g, c, [0, 2.14, 0], .075, .10), '吊塔 · 下垂承托柱');
  rounded(g, MAT.plasticWhite, 0, 1.78, 0, .24, .82, .23);
  for (const x of [-.112, .112]) block(g, MAT.aluminium, x, 1.68, .125, .021, 1.13, .025);
  for (const y of [1.10, 1.43]) {
    rounded(g, MAT.plasticWhite, 0, y, .18, .43, .055, .44);
    block(g, MAT.aluminium, 0, y + .030, .18, .40, .009, .41);
    for (const x of [-.205, .205]) block(g, MAT.steel, x, y + .055, .18, .014, .06, .42);
  }
  rounded(g, MAT.plasticGrey, 0, 1.005, .18, .40, .14, .40);
  block(g, MAT.aluminium, 0, 1.01, .386, .15, .016, .018);
  for (const [i, material] of [MAT.greenAccent, MAT.blueAccent, MAT.yellow].entries()) {
    cylinder(g, material, -.072 + i * .072, 2.01, .128, .025, .020, 'z', 16);
    cylinder(g, MAT.plasticDark, -.072 + i * .072, 2.01, .142, .010, .009, 'z', 12);
  }
  for (const y of [1.65, 1.79]) for (const x of [-.055, .055]) {
    rounded(g, MAT.plasticGrey, x, y, .128, .068, .075, .014, .010);
    block(g, MAT.plasticDark, x - .015, y, .139, .008, .021, .005);
    block(g, MAT.plasticDark, x + .015, y, .139, .008, .021, .005);
  }
  link(g, [-.27, 1.10, .02], [-.27, 2.20, .02], .019, .019, MAT.steel);
  link(g, [-.27, 1.20, .02], [-.112, 1.20, .125], .025, .025, MAT.steel);
  link(g, [-.40, 2.18, .02], [-.14, 2.18, .02], .019, .019, MAT.steel);
  for (const x of [-.39, -.15]) tube(g, [[x, 2.18, .02], [x, 2.12, .04], [x + .025, 2.12, .04]], .008, MAT.steel);
  if (monitor) screen(g, .015, 1.88, .28, .40, .25, surgicalVitalsMaterial(), '吊塔 · 麻醉监护屏');
  if (suction) { const bottles = suctionBottles(); bottles.position.set(0, 1.135, .18); g.add(bottles); }
  tube(g, [[-.07, 2.02, .14], [-.17, 1.83, .19], [-.20, 1.50, .10], [-.085, 1.48, .10]], .009, MAT.greenAccent);
  g.userData.medicalPendant = { joints: [top, a, b, c, [0, 2.14, 0]] };
  return g;
}

import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { block } from '../../../../render/geometry/mesh-primitives.js';
import { component } from '../../../../render/geometry/finish-model.js';
import { cylinder, rounded, tube } from '../../../../render/geometry/component-primitives.js';
import { panelMaterial } from '../../../../render/screens/equipment-panel.js';
import { screen } from '../../../displays/equipment-screen.js';
import { wheels } from '../../mobility/caster-base.js';

export function segmentedOperatingTable({ sideBoards = true } = {}) {
  const g = new THREE.Group(); g.name = '手术室 · 分段电动手术床';
  rounded(g, MAT.plasticGrey, 0, .13, .18, .82, .16, 1.09, .075);
  wheels(g, .67, .88, .045);
  component(rounded(g, MAT.plasticWhite, 0, .48, .18, .36, .57, .46, .045), '手术床 · 升降柱');
  for (const y of [.28, .41, .54, .67]) rounded(g, MAT.aluminium, 0, y, .18, .39, .025, .49, .015);
  component(rounded(g, MAT.plasticGrey, 0, .782, .12, .42, .11, .70), '手术床 · 台面承托');
  const pad = new THREE.MeshStandardMaterial({ color: 0x20282b, roughness: .69 });
  const sections = [[-.955, .25], [-.63, .37], [-.17, .51], [.34, .47], [.82, .45]];
  for (const [i, [z, length]] of sections.entries()) {
    rounded(g, MAT.aluminium, 0, .845, z, .59, .058, length - .015, .018);
    component(rounded(g, pad, 0, .905, z, .585, .080, length - .026, .023), '手术床 · 分段床垫 ' + (i + 1));
    if (i) for (const side of [-1, 1]) cylinder(g, MAT.steel, side * .303, .842, z - length / 2, .026, .035, 'x', 16);
  }
  for (const side of [-1, 1]) {
    block(g, MAT.steel, side * .326, .855, .10, .028, .037, 1.50);
    if (!sideBoards) continue;
    block(g, MAT.plasticGrey, side * .36, .84, -.38, .09, .05, .10);
    rounded(g, MAT.aluminium, side * .45, .86, -.24, .27, .045, .49, .02);
    rounded(g, pad, side * .45, .897, -.24, .27, .060, .49, .023);
  }
  const hand = new THREE.Group(); hand.position.set(.39, .61, .45); hand.rotation.z = -.10; g.add(hand);
  rounded(hand, MAT.plasticDark, 0, 0, 0, .085, .22, .035, .014);
  for (let i = 0; i < 5; i++) for (const side of [-1, 1]) rounded(hand, i === 0 ? MAT.blueAccent : MAT.plasticGrey,
    side * .021, .070 - i * .035, .021, .022, .021, .006, .005);
  tube(g, [[.39, .50, .45], [.40, .29, .51], [.30, .23, .47], [.23, .40, .21]], .008, MAT.plasticDark);
  screen(g, 0, .51, .421, .20, .12, panelMaterial('床位调节', ['高度   0.90 m', '水平位']), '手术床 · 底座控制屏');
  g.userData.operatingTable = { sections: sections.length, head: -.955, foot: 1.045 };
  return g;
}

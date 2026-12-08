import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { link, rounded, tube } from '../../../../render/geometry/component-primitives.js';
import { panelMaterial } from '../../../../render/screens/equipment-panel.js';
import { screen } from '../../../displays/equipment-screen.js';
import { wheels } from '../../mobility/caster-base.js';

export function tourniquetUnit() {
  const g = new THREE.Group(); g.name = '气囊止血器';
  rounded(g, MAT.plasticGrey, 0, .12, 0, .43, .055, .40); wheels(g, .34, .31, .035);
  link(g, [0, .13, 0], [0, 1.14, 0], .032, .032, MAT.steel);
  rounded(g, MAT.plasticWhite, 0, 1.15, 0, .34, .23, .23);
  screen(g, 0, 1.16, .121, .27, .15, panelMaterial('气囊止血器', ['通道 A    待机', '通道 B    待机']), '气囊止血器 · 双通道屏');
  for (const [x, mat] of [[-.09, MAT.blueAccent], [.09, MAT.orange]]) {
    tube(g, [[x, 1.05, .11], [x * 1.5, .94, .17], [x * 1.5, .72, .17], [x, .63, .07]], .008, mat);
    rounded(g, MAT.fabricGrey, x, .66, .05, .12, .13, .10, .018);
  }
  return g;
}

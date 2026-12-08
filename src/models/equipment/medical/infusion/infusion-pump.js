import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { cylinder, rounded } from '../../../../render/geometry/component-primitives.js';
import { panelMaterial } from '../../../../render/screens/equipment-panel.js';
import { screen } from '../../../displays/equipment-screen.js';

export function infusionPump() {
  const g = new THREE.Group();
  g.name = '输液泵';
  rounded(g, MAT.plasticGrey, 0, .010, 0, .196, .020, .143, .007);
  rounded(g, MAT.plasticWhite, 0, .076, 0, .228, .126, .164, .018);
  rounded(g, MAT.plasticGrey, .064, .076, .084, .071, .093, .013, .009);
  rounded(g, MAT.plasticDark, .081, .069, .093, .010, .042, .011, .003);
  screen(g, -.038, .089, .084, .107, .056,
    panelMaterial('输液泵', ['06.0 mL/h'], { dark: true }), '输液泵 · 流速显示');
  for (const [x, material] of [[-.071, MAT.ledGreen], [-.041, MAT.plasticGrey], [-.011, MAT.plasticGrey]])
    cylinder(g, material, x, .043, .085, .006, .006, 'z', 12);
  return g;
}

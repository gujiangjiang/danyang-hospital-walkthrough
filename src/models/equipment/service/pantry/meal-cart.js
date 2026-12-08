import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { block } from '../../../../render/geometry/mesh-primitives.js';
import { cylinder, rounded, tube } from '../../../../render/geometry/component-primitives.js';
import { wheels } from '../../mobility/caster-base.js';
import { sign } from '../../../signage/framed-sign.js';
import { part } from '../mark-part.js';

export function mealCart() {
  const g = new THREE.Group();
  g.userData.mealCart = { casters: 4, coveredTrays: 2 };
  wheels(g, .64, .45, .05);
  rounded(g, MAT.steel, 0, .22, 0, .81, .045, .57, .014);
  rounded(g, MAT.plasticWhite, 0, .53, 0, .75, .58, .51, .014);
  for (const x of [-.18, .18]) {
    block(g, MAT.steel, x, .53, .266, .35, .55, .015);
    block(g, MAT.darkMetal, x + (x < 0 ? .14 : -.14), .64, .282, .013, .14, .020);
    const tray = part(g, '带罩餐盘', 'coveredMealTray');
    rounded(tray, MAT.steel, x, .865, 0, .32, .025, .34, .018);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(.145, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), MAT.steel);
    dome.position.set(x, .883, 0); tray.add(dome);
    cylinder(tray, MAT.plasticDark, x, 1.032, 0, .022, .020);
  }
  rounded(g, MAT.steel, 0, .84, 0, .84, .045, .60, .014);
  tube(g, [[-.32, .84, -.32], [-.32, 1.08, -.32], [.32, 1.08, -.32], [.32, .84, -.32]], .018, MAT.chrome);
  sign(g, 0, .47, .281, 0, .40, .10, '配餐周转车', '', { theme: 'clinical' });
  return g;
}

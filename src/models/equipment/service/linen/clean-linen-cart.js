import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { cylinder, rounded, tube } from '../../../../render/geometry/component-primitives.js';
import { wheels } from '../../mobility/caster-base.js';
import { sign } from '../../../signage/framed-sign.js';
import { foldedLinen } from './folded-linen.js';

export function cleanLinenCart() {
  const g = new THREE.Group();
  g.userData.cleanLinenCart = { casters: 4, foldedStacks: 2 };
  wheels(g, .63, .46, .05);
  for (const x of [-.32, .32]) for (const z of [-.23, .23]) cylinder(g, MAT.chrome, x, .53, z, .014, .70);
  rounded(g, MAT.aluminium, 0, .22, 0, .76, .035, .56, .014);
  rounded(g, MAT.plasticWhite, 0, .47, 0, .64, .46, .44, .018);
  rounded(g, MAT.aluminium, 0, .74, 0, .76, .035, .56, .014);
  for (const x of [-.18, .18]) foldedLinen(g, x, .774, 0, .31);
  tube(g, [[-.32, .74, -.32], [-.32, 1.10, -.32], [.32, 1.10, -.32], [.32, .74, -.32]], .016, MAT.chrome);
  sign(g, 0, .49, .238, 0, .40, .10, '洁净被服周转', '', { theme: 'clinical' });
  return g;
}

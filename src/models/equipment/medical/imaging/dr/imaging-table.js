import * as THREE from 'three';
import { MAT } from '../../../../../render/materials/palette.js';
import { block } from '../../../../../render/geometry/mesh-primitives.js';
import { component } from '../../../../../render/geometry/finish-model.js';
import { cylinder, rounded } from '../../../../../render/geometry/component-primitives.js';
import { trim, carbon } from './materials.js';

export function imagingTable() {
  const g = new THREE.Group(); g.name = 'DR · 浮动摄影床';
  rounded(g, MAT.darkMetal, 0, .032, 0, .70, .064, 1.29, .024);
  rounded(g, trim, 0, .108, 0, .74, .107, 1.33, .040);
  rounded(g, MAT.plasticWhite, 0, .313, 0, .68, .323, 1.24, .048);
  rounded(g, MAT.plasticGrey, 0, .477, 0, .67, .026, 1.22);
  rounded(g, MAT.plasticWhite, 0, .540, 0, .70, .112, 1.27, .028);

  // The floating top rides on two slides above the detector tray.
  for (const x of [-.274, .274]) {
    block(g, MAT.darkMetal, x, .610, 0, .050, .050, 1.17);
    block(g, MAT.aluminium, x, .642, 0, .066, .023, 1.48);
    for (const z of [-.46, .46]) rounded(g, MAT.plasticGrey, x, .675, z, .106, .067, .24);
  }
  rounded(g, MAT.plasticGrey, 0, .645, 0, .521, .104, .61);
  rounded(g, MAT.plasticWhite, .273, .648, 0, .067, .089, .533, .018);
  rounded(g, MAT.plasticDark, .310, .655, 0, .014, .024, .194, .004);
  rounded(g, MAT.aluminium, 0, .721, 0, .858, .055, 2.20, .018);
  component(rounded(g, carbon, 0, .757, 0, .842, .028, 2.20, .012), 'DR · 碳纤维床板');
  for (const side of [-1, 1]) {
    block(g, MAT.plasticGrey, side * .417, .738, 0, .016, .012, 1.91);
    for (const z of [-1.04, 1.04]) rounded(g, trim, side * .380, .722, z, .093, .047, .12, .014);
  }

  // Low foot controls sit under the table edge, off the surrounding aisle.
  rounded(g, trim, .382, .031, 0, .185, .056, .68, .016);
  for (const z of [-.215, -.073, .073, .215]) {
    rounded(g, MAT.plasticDark, .398, .065, z, .127, .025, .113, .007);
    for (const rib of [-.027, 0, .027]) block(g, MAT.plasticGrey, .407, .079, z + rib, .075, .004, .007);
  }
  cylinder(g, MAT.red, .360, .553, .49, .019, .019, 'x', 16);
  block(g, trim, -.354, .546, .36, .012, .026, .14);
  return g;
}

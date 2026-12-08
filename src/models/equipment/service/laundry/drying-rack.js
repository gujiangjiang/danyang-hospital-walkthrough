import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { cylinder, link, rounded } from '../../../../render/geometry/component-primitives.js';
import { part } from '../mark-part.js';
import { hanger } from './hanger.js';

export function dryingRack() {
  const g = new THREE.Group();
  g.userData.floorDrying = { rails: 3, hangers: 3, towels: 2 };
  for (const x of [-.54, .54]) {
    for (const z of [-.29, .29]) {
      link(g, [x, .055, z], [x, 1.59, 0], .025, .025, MAT.chrome);
      cylinder(g, MAT.plasticGrey, x, .030, z, .026, .060);
    }
    cylinder(g, MAT.chrome, x, .075, 0, .018, .60, 'z');
    cylinder(g, MAT.chrome, x, 1.02, 0, .012, .48, 'z');
    cylinder(g, MAT.aluminium, x, 1.12, 0, .032, .065, 'x');
  }
  for (const [y, z] of [[1.59, 0], [1.02, -.18], [1.02, .18]]) {
    const rail = part(g, '晾晒横杆', 'rackRail');
    cylinder(rail, MAT.chrome, 0, y, z, .014, 1.24, 'x');
  }
  for (const x of [-.38, 0, .38]) hanger(g, x, 1.59, 0);
  for (const [x, z, material] of [[-.29, -.18, MAT.bedSheet], [.27, .18, MAT.blanket]]) {
    const towel = part(g, '搭杆晾晒毛巾', 'dryingTowel');
    rounded(towel, material, x, .80, z - .016, .40, .45, .014, .006);
    rounded(towel, material, x, .82, z + .016, .40, .41, .014, .006);
    cylinder(towel, material, x, 1.025, z, .024, .40, 'x');
  }
  return g;
}

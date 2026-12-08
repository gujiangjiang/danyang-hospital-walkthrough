import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { block } from '../../../../render/geometry/mesh-primitives.js';
import { cylinder, rounded } from '../../../../render/geometry/component-primitives.js';

export function anesthesiaDesk() {
  const g = new THREE.Group(); g.name = '麻醉工作台';
  for (const x of [-.46, .46]) for (const z of [-.17, .17]) cylinder(g, MAT.plasticGrey, x, .025, z, .025, .05);
  rounded(g, MAT.plasticWhite, 0, .50, 0, 1.06, .91, .46);
  block(g, MAT.steel, 0, .97, .02, 1.10, .045, .51);
  for (const x of [-.26, .26]) for (let i = 0; i < 4; i++) {
    rounded(g, MAT.plasticGrey, x, .21 + i * .19, .241, .49, .17, .025, .01);
    block(g, MAT.aluminium, x, .23 + i * .19, .26, .17, .014, .018);
  }
  for (let i = 0; i < 4; i++) rounded(g, [MAT.plasticWhite, MAT.blueAccent, MAT.plasticGrey, MAT.plasticWhite][i],
    -.36 + i * .24, 1.075, -.04, .18, .16, .23, .014);
  return g;
}

import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { block } from '../../../../render/geometry/mesh-primitives.js';
import { cylinder, tube } from '../../../../render/geometry/component-primitives.js';

export function suctionBottles() {
  const g = new THREE.Group(); g.name = '双瓶负压吸引装置';
  block(g, MAT.steel, 0, .02, 0, .34, .035, .20);
  const jar = MAT.glass.clone(); jar.color.setHex(0xd3e5d8); jar.opacity = .40;
  for (const x of [-.085, .085]) {
    cylinder(g, jar, x, .16, 0, .070, .25);
    cylinder(g, MAT.plasticWhite, x, .297, 0, .075, .027);
    cylinder(g, MAT.blueAccent, x - .025, .323, 0, .015, .037);
    cylinder(g, MAT.plasticGrey, x + .025, .323, 0, .015, .037);
    for (let i = 0; i < 4; i++) block(g, MAT.plasticGrey, x + .018, .08 + i * .045, .069, .04, .002, .003);
    tube(g, [[x - .025, .34, 0], [x - .035, .45, -.05], [x, .48, -.08]], .007, MAT.plasticGrey);
  }
  g.userData.suctionBottles = 2; return g;
}

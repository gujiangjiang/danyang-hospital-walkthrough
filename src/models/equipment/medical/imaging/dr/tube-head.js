import * as THREE from 'three';
import { MAT } from '../../../../../render/materials/palette.js';
import { block } from '../../../../../render/geometry/mesh-primitives.js';
import { cylinder, rounded } from '../../../../../render/geometry/component-primitives.js';

// Common tube and collimator, mounted on the ceiling yoke or the cart arm.
export function tubeHead() {
  const g = new THREE.Group();
  cylinder(g, MAT.plasticWhite, 0, 0, 0, .135, .324, 'x');
  for (const side of [-1, 1]) {
    cylinder(g, MAT.aluminium, side * .164, 0, 0, .111, .022, 'x');
    cylinder(g, MAT.plasticWhite, side * .182, 0, 0, .091, .025, 'x');
  }
  rounded(g, MAT.plasticGrey, 0, -.121, 0, .227, .073, .192);
  rounded(g, MAT.plasticWhite, 0, -.178, 0, .254, .106, .239, .021);
  rounded(g, MAT.darkMetal, 0, -.232, 0, .206, .022, .186, .008);
  block(g, MAT.black, 0, -.245, 0, .149, .008, .131);
  block(g, MAT.yellow, .073, -.166, .121, .043, .027, .004);
  return g;
}

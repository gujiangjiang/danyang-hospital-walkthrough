import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { cylinder, tube } from '../../render/geometry/component-primitives.js';

// Accessible rooms add floor supports and an emergency pull cord.
export function toiletGrabRails({ offset = .31, back = -.34, accessible = false } = {}) {
  const root = new THREE.Group(); root.name = '坐便器双侧扶手';
  root.userData.toiletGrabRails = true;
  const reach = accessible ? .33 : .20;
  for (const side of [-1, 1]) {
    const x = side * offset;
    tube(root, [[x, .72, back], [x, .72, back + .09], [x, .72, reach - .08],
      [x, .70, reach - .01], [x, .64, reach]], .015, MAT.chrome);
    cylinder(root, MAT.chrome, x, .72, back, .034, .017, 'z');
    if (accessible) {
      cylinder(root, MAT.chrome, x, .345, reach - .025, .017, .67);
      cylinder(root, MAT.chrome, x, .010, reach - .025, .034, .02);
    }
  }
  if (accessible) {
    block(root, MAT.red, -offset, 1.05, back + .02, .07, .10, .04);
    cylinder(root, MAT.red, -offset, .65, back + .05, .005, .72, 'y', 8);
  }
  return root;
}

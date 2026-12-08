import { MAT } from '../../render/materials/palette.js';
import { block } from '../../render/geometry/mesh-primitives.js';

export function addSlottedFloorDrain(group, x, y, z) {
  block(group, MAT.steel, x, y, z, .12, .018, .12);
  for (let slot = 0; slot < 5; slot++) {
    block(group, MAT.darkMetal, x - .04 + slot * .02, y + .010, z, .008, .002, .085);
  }
}

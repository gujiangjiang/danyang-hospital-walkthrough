import { MAT } from '../../../../render/materials/palette.js';
import { block } from '../../../../render/geometry/mesh-primitives.js';

export function vent(g, x, y, z, width, height, count = 12) {
  block(g, MAT.darkMetal, x, y, z, width, height, .018);
  for (let i = 0; i < count; i++) block(g, MAT.aluminium, x, y - height / 2 + (i + .5) * height / count,
    z + .011, width, .010, .015);
}

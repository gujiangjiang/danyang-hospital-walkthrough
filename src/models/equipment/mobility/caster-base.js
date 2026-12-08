import { MAT } from '../../../render/materials/palette.js';
import { cylinder, link, rounded } from '../../../render/geometry/component-primitives.js';

export function wheels(group, width, depth, radius = .045) {
  for (const x of [-width / 2, width / 2]) for (const z of [-depth / 2, depth / 2]) {
    cylinder(group, MAT.rubber, x, radius, z, radius, .035, 'x', 16);
    link(group, [x, radius, z], [x, radius + .11, z], .025, .032, MAT.steel);
    rounded(group, MAT.plasticGrey, x, radius + .014, z, .065, .065, .07, .012);
  }
}

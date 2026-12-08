import { MAT } from '../../../../render/materials/palette.js';
import { block } from '../../../../render/geometry/mesh-primitives.js';
import { cylinder } from '../../../../render/geometry/component-primitives.js';

export function fan(g, x, y, z, radius) {
  cylinder(g, MAT.darkMetal, x, y, z, radius, .07, 'z', 28);
  for (let i = 0; i < 7; i++) {
    const a = i * Math.PI * 2 / 7;
    const blade = block(g, MAT.aluminium, x + Math.cos(a) * radius * .45,
      y + Math.sin(a) * radius * .45, z + .055, radius * .65, radius * .16, .023);
    blade.rotation.z = a + .35;
  }
  cylinder(g, MAT.steel, x, y, z + .075, radius * .18, .035, 'z');
  for (let i = -3; i <= 3; i++) block(g, MAT.darkMetal, x + i * radius / 4, y, z + .10,
    .009, Math.sqrt(radius * radius - (i * radius / 4) ** 2) * 2, .008);
}

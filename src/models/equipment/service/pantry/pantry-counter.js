import { MAT } from '../../../../render/materials/palette.js';
import { block } from '../../../../render/geometry/mesh-primitives.js';
import { cylinder, rounded, tube } from '../../../../render/geometry/component-primitives.js';
import { sign } from '../../../signage/framed-sign.js';
import { cabinet } from '../../../furniture/storage/cabinet.js';
import { part } from '../mark-part.js';

export function pantryCounter() {
  const g = cabinet({ w: 1.56, h: .85, d: .56, doors: 3 });
  rounded(g, MAT.corian, 0, .878, 0, 1.60, .05, .62, .016);
  block(g, MAT.steel, 0, .97, -.30, 1.59, .18, .02);
  const microwave = part(g, '微波炉', 'microwave');
  rounded(microwave, MAT.plasticWhite, -.37, 1.08, -.035, .58, .35, .43, .018);
  rounded(microwave, MAT.plasticDark, -.405, 1.08, .185, .45, .27, .018, .018);
  block(microwave, MAT.darkMetal, -.42, 1.08, .198, .32, .18, .005);
  for (let i = 0; i < 16; i++) block(microwave, MAT.wallDark, -.57 + i * .020, 1.08, .202, .003, .17, .002);
  for (let i = 0; i < 9; i++) block(microwave, MAT.wallDark, -.42, 1.00 + i * .020, .202, .31, .003, .002);
  block(microwave, MAT.chrome, -.18, 1.08, .216, .014, .17, .025);
  for (const y of [1.04, 1.13]) cylinder(microwave, MAT.darkMetal, -.108, y, .194, .024, .016, 'z');
  for (const x of [-.58, -.16]) for (const z of [-.18, .11]) cylinder(microwave, MAT.plasticDark, x, .91, z, .025, .028);
  const kettle = part(g, '电热水壶及底座', 'kettle');
  block(kettle, MAT.plasticDark, .34, .915, .03, .25, .025, .24);
  cylinder(kettle, MAT.steel, .34, 1.045, .03, .078, .22);
  cylinder(kettle, MAT.plasticDark, .34, 1.162, .03, .079, .020);
  tube(kettle, [[.285, 1.10, .03], [.23, 1.14, .03], [.205, 1.19, .03]], .016, MAT.steel);
  tube(kettle, [[.405, 1.14, .03], [.46, 1.12, .03], [.47, 1.00, .03], [.405, .97, .03]], .012, MAT.plasticDark);
  sign(g, 0, .65, .302, 0, .57, .10, '配餐操作台', '', { theme: 'clinical' });
  return g;
}

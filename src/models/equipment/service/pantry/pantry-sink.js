import { MAT } from '../../../../render/materials/palette.js';
import { block } from '../../../../render/geometry/mesh-primitives.js';
import { cylinder, tube } from '../../../../render/geometry/component-primitives.js';
import { cabinet } from '../../../furniture/storage/cabinet.js';
import { part } from '../mark-part.js';

export function pantrySink() {
  const g = cabinet({ w: .86, h: .63, d: .56 });
  const basin = part(g, '单槽配餐清洗池', 'pantryBasin');
  block(basin, MAT.steel, 0, .65, 0, .77, .025, .50);
  for (const s of [-1, 1]) {
    block(basin, MAT.steel, s * .386, .76, 0, .028, .23, .56);
    block(basin, MAT.steel, 0, .76, s * .265, .80, .23, .028);
    block(basin, MAT.steel, s * .424, .888, 0, .05, .025, .62);
    block(basin, MAT.steel, 0, .888, s * .294, .85, .025, .035);
  }
  cylinder(basin, MAT.darkMetal, 0, .666, .05, .025, .003);
  const tap = part(g, '配餐池鹅颈龙头', 'pantryTap');
  tube(tap, [[0, .90, -.27], [0, 1.15, -.27], [0, 1.20, -.12], [0, 1.16, .04], [0, 1.10, .04]], .013, MAT.chrome);
  block(tap, MAT.chrome, .05, .94, -.27, .078, .017, .025);
  block(g, MAT.steel, 0, 1.00, -.30, .88, .23, .022);
  return g;
}

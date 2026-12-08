import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { block } from '../../../../render/geometry/mesh-primitives.js';
import { cylinder, tube } from '../../../../render/geometry/component-primitives.js';
import { part } from '../mark-part.js';

export function washTrough() {
  const g = new THREE.Group(), width = 1.20, depth = .58;
  g.userData.utilityTrough = { basins: 2, taps: 2 };
  for (const x of [-.55, .55]) for (const z of [-.24, .24]) {
    block(g, MAT.steel, x, .43, z, .035, .80, .035);
    block(g, MAT.plasticDark, x, .035, z, .044, .045, .044);
  }
  block(g, MAT.steel, 0, .18, 0, 1.15, .025, .48);
  for (const z of [-depth / 2, depth / 2]) block(g, MAT.steel, 0, .88, z, width, .05, .045);
  for (const x of [-width / 2, 0, width / 2]) block(g, MAT.steel, x, .88, 0, .042, .05, depth);
  for (const x of [-.30, .30]) {
    const basin = part(g, '独立深清洗池', 'utilityBasin');
    block(basin, MAT.steel, x, .65, 0, .55, .022, .52);
    for (const s of [-1, 1]) {
      block(basin, MAT.steel, x + s * .267, .76, 0, .020, .22, .52);
      block(basin, MAT.steel, x, .76, s * .25, .55, .22, .020);
    }
    cylinder(basin, MAT.darkMetal, x, .664, .05, .025, .003);
    tube(basin, [[x, .64, .05], [x, .39, .05], [x + .09, .32, -.10],
      [x + .09, .30, -.22], [x + .09, .028, -.22]], .018, MAT.plasticGrey);
    cylinder(basin, MAT.steel, x + .09, .014, -.22, .035, .018);
    const tap = part(g, '清洗池鹅颈龙头', 'utilityTap');
    tube(tap, [[x, .89, -.22], [x, 1.13, -.22], [x, 1.18, -.10], [x, 1.15, .015], [x, 1.08, .015]], .013, MAT.chrome);
    block(tap, MAT.blueAccent, x + .045, .94, -.22, .065, .018, .023);
  }
  block(g, MAT.steel, 0, 1.00, -.30, width + .025, .26, .022);
  return g;
}

import { MAT } from '../../../../render/materials/palette.js';
import { block } from '../../../../render/geometry/mesh-primitives.js';
import { rounded } from '../../../../render/geometry/component-primitives.js';
import { sign } from '../../../signage/framed-sign.js';
import { cabinet } from '../../../furniture/storage/cabinet.js';
import { part } from '../mark-part.js';
import { paperCup } from './paper-cup.js';

export function cupCabinet() {
  const g = cabinet({ w: .70, h: .85, d: .49 });
  rounded(g, MAT.corian, 0, .872, 0, .72, .044, .54, .014);
  block(g, MAT.steel, -.17, .903, .02, .27, .018, .28);
  for (const x of [-.23, -.12]) for (const z of [-.045, .065]) paperCup(g, x, .913, z);
  const tissue = part(g, '纸巾盒', 'tissueBox');
  rounded(tissue, MAT.plasticWhite, .17, .957, .02, .22, .12, .13, .012);
  block(tissue, MAT.plasticDark, .17, 1.020, .02, .14, .006, .008);
  block(tissue, MAT.bedSheet, .17, 1.055, .02, .09, .066, .004);
  sign(g, 0, .64, .275, 0, .40, .10, '水杯与备品', '', { theme: 'clinical' });
  return g;
}

import { MAT } from '../../../../render/materials/palette.js';
import { block } from '../../../../render/geometry/mesh-primitives.js';
import { rounded } from '../../../../render/geometry/component-primitives.js';
import { part } from '../mark-part.js';

export function foldedLinen(parent, x, y, z, width = .44) {
  const stack = part(parent, '整叠洁净被服', 'foldedLinen');
  for (let i = 0; i < 3; i++) {
    rounded(stack, i === 1 ? MAT.blanket : MAT.bedSheet, x, y + i * .034, z, width, .032, .34, .012);
    block(stack, MAT.bedSheet, x, y + i * .034 - .005, z + .169, width - .025, .006, .004);
  }
  return stack;
}

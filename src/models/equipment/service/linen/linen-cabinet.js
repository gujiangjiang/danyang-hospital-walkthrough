import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { block, pane } from '../../../../render/geometry/mesh-primitives.js';
import { sign } from '../../../signage/framed-sign.js';
import { part } from '../mark-part.js';
import { foldedLinen } from './folded-linen.js';

export function linenCabinet() {
  const g = new THREE.Group(), w = 1.28, d = .50;
  g.userData.cleanLinenCabinet = { shelves: 4, foldedStacks: 6, doors: 2 };
  block(g, MAT.aluminium, 0, .065, 0, w, .12, d);
  block(g, MAT.laminate, 0, 1.13, -.24, w, 1.98, .025);
  for (const x of [-.625, 0, .625]) block(g, MAT.laminate, x, 1.13, 0, .027, 1.98, d);
  for (const y of [.15, .65, 1.14, 1.63, 2.11]) block(g, MAT.laminate, 0, y, 0, w, .028, d);
  for (const x of [-.31, .31]) {
    block(g, MAT.laminate, x, .40, .257, .59, .46, .021);
    block(g, MAT.darkMetal, x + (x < 0 ? .24 : -.24), .43, .279, .014, .12, .025);
    const door = part(g, '封闭观察玻璃柜门', 'linenDoor');
    pane(door, MAT.glass, x, 1.38, .258, .58, 1.38);
    for (const s of [-1, 1]) {
      block(door, MAT.aluminium, x + s * .29, 1.38, .258, .023, 1.42, .025);
      block(door, MAT.aluminium, x, 1.38 + s * .70, .258, .60, .023, .025);
    }
    block(door, MAT.darkMetal, x + (x < 0 ? .24 : -.24), 1.30, .284, .014, .14, .026);
    for (const y of [.68, 1.17, 1.66]) foldedLinen(g, x, y, 0);
  }
  sign(g, 0, 2.035, .278, 0, .58, .09, '洁净被服 · 分类存放', '', { theme: 'clinical' });
  return g;
}

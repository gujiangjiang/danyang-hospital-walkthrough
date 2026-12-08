import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { block } from '../../../render/geometry/mesh-primitives.js';
import { cylinder } from '../../../render/geometry/component-primitives.js';
import { sign } from '../../signage/framed-sign.js';
import { sizes } from './footprints.js';
import { vent } from './shared/vent.js';

export function auxiliary(type) {
  const g = new THREE.Group(), [w, d] = sizes[type];
  block(g, MAT.darkMetal, 0, .015, 0, w - .04, .03, d - .04);
  block(g, MAT.plasticGrey, 0, .75, 0, w, 1.45, d);
  vent(g, 0, .64, d / 2 + .015, w - .12, .63);
  block(g, MAT.screen, -.18, 1.29, d / 2 + .02, .20, .12, .025);
  if (type === 'water' || type === 'gas') {
    for (const x of [-.30, .28]) {
      cylinder(g, MAT.steel, x, 1.52, -.10, .031, .32);
      cylinder(g, MAT.plasticWhite, x, 1.67, -.06, .07, .04, 'z');
      cylinder(g, MAT.darkMetal, x, 1.67, -.034, .052, .008, 'z');
    }
  }
  sign(g, 0, 1.12, d / 2 + .04, 0, w - .16, .14,
    type === 'water' ? '水处理设备' : type === 'gas' ? '医用气体汇流控制' : '设备控制柜', '', { theme: 'clinical' });
  g.userData.machine = { type, front: d / 2 + .05 };
  return g;
}

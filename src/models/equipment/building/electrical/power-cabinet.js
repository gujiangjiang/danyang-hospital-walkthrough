import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { block } from '../../../../render/geometry/mesh-primitives.js';
import { sign } from '../../../signage/framed-sign.js';
import { sizes } from '../footprints.js';
import { vent } from '../shared/vent.js';

export function power(type) {
  const g = new THREE.Group(), battery = type === 'battery';
  const [w, d] = sizes[type], height = battery ? 1.85 : type === 'electrical' ? 2.10 : 1.68;
  block(g, MAT.plasticGrey, 0, height / 2 + .05, 0, w, height, d);
  block(g, MAT.darkMetal, 0, .07, 0, w + .015, .14, d + .015);
  for (const x of [-w / 2 + .035, w / 2 - .035]) block(g, MAT.aluminium, x, height / 2, d / 2 + .01, .013, height - .08, .018);
  if (battery) {
    for (let i = 0; i < 5; i++) {
      const y = .32 + i * .29;
      block(g, MAT.darkMetal, 0, y, d / 2 + .011, w - .10, .012, .012);
      for (const x of [-.22, .22]) block(g, MAT.darkMetal, x, y + .09, d / 2 + .024, .12, .025, .022);
    }
  } else {
    block(g, MAT.darkMetal, -.08, height - .22, d / 2 + .015, .31, .20, .022);
    block(g, MAT.screen, -.08, height - .22, d / 2 + .03, .25, .14, .012);
    for (let i = 0; i < 3; i++) block(g, i ? MAT.ledGreen : MAT.ledBlue, .17, height - .15 - i * .047, d / 2 + .026, .020, .020, .018);
    vent(g, 0, .45, d / 2 + .021, w - .15, .35);
    if (type === 'electrical') for (let i = 0; i < 4; i++)
      block(g, MAT.darkMetal, 0, .85 + i * .16, d / 2 + .024, .38, .062, .025);
  }
  sign(g, 0, height - .46, d / 2 + .031, 0, w - .14, .13,
    battery ? '电池柜' : type === 'electrical' ? '低压配电柜' : 'UPS 不间断电源', '', { theme: 'clinical' });
  g.userData.machine = { type, front: d / 2 + .04 };
  return g;
}

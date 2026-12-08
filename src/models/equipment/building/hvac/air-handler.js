import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { block } from '../../../../render/geometry/mesh-primitives.js';
import { sign } from '../../../signage/framed-sign.js';
import { sizes } from '../footprints.js';
import { fan } from './fan.js';
import { vent } from '../shared/vent.js';

const paint = new THREE.MeshStandardMaterial({ color: 0x879d9b, roughness: .65, metalness: .26 });

const insulation = new THREE.MeshStandardMaterial({ color: 0xa7aa9e, roughness: .95 });

export function air(type, ceiling) {
  const g = new THREE.Group(), [w, d] = sizes[type], h = type === 'fresh' ? 1.75 : 1.50;
  for (const s of [-1, 1]) block(g, MAT.darkMetal, 0, .11, s * (d / 2 - .13), w + .06, .22, .10);
  block(g, paint, 0, h / 2 + .2, 0, w, h, d);
  const panels = type === 'fresh' ? 3 : 2;
  for (let i = 1; i < panels; i++) block(g, MAT.aluminium, -w / 2 + w * i / panels, h / 2 + .2, d / 2 + .012, .018, h - .04, .023);
  for (let i = 0; i < panels; i++) block(g, MAT.darkMetal, -w / 2 + w * (i + .85) / panels, 1.02, d / 2 + .028, .018, .15, .026);
  fan(g, w * .23, 1.05, d / 2 + .023, Math.min(.30, w * .21));
  vent(g, -w * .25, 1.05, d / 2 + .02, w * .30, .64, 15);
  const top = Math.max(h + .43, ceiling - .22), ductW = Math.min(.58, w * .40);
  block(g, insulation, 0, (h + .2 + top) / 2, 0, ductW, top - h - .2, .46);
  block(g, MAT.aluminium, 0, top - .16, 0, w * .85, .38, .48);
  for (const x of [-w * .32, w * .32]) {
    block(g, MAT.steel, x, top - .16, 0, .025, .43, .53);
    block(g, MAT.steel, x, (top + ceiling) / 2, .13, .012, Math.max(.03, ceiling - top), .012);
  }
  sign(g, -w * .20, 1.55, d / 2 + .031, 0, Math.min(.65, w * .44), .13,
    type === 'fresh' ? '新风处理机组' : type === 'exhaust' ? '排烟风机' : '空调处理机组', '', { theme: 'clinical' });
  g.userData.machine = { type, front: d / 2 + .13, ductHigh: top + .03, filterPanels: panels };
  return g;
}

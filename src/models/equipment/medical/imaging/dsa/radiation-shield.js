import * as THREE from 'three';
import { MAT } from '../../../../../render/materials/palette.js';
import { block, pane } from '../../../../../render/geometry/mesh-primitives.js';
import { rounded, pivot, beam, link } from './instrument-parts.js';

export function radiationShield(ceiling) {
  const g = new THREE.Group();
  g.userData.ceilingAttachment = 'medical';
  rounded(g, MAT.plasticWhite, 1.03, ceiling - .035, .40, .30, .07, .30);
  pivot(g, 1.03, ceiling - .15, .40, .075, .22);
  beam(g, [1.03, ceiling - .21, .40], [.55, 2.62, .22], .075, .09);
  pivot(g, .55, 2.62, .22, .065, .12);
  beam(g, [.55, 2.62, .22], [0, 2.26, 0], .07, .08);
  pivot(g, 0, 2.26, 0, .06, .12);
  link(g, [0, 2.22, 0], [0, 1.94, 0], .022, MAT.steel);
  const plate = new THREE.Group(); plate.rotation.y = -Math.PI / 2;
  for (const x of [-.32, .32]) block(plate, MAT.aluminium, x, 1.60, 0, .023, .66, .027);
  for (const y of [1.28, 1.92]) block(plate, MAT.aluminium, 0, y, 0, .66, .023, .027);
  const glass = MAT.glass.clone(); glass.color.setHex(0xb9dbca); glass.opacity = .30;
  const screen = pane(plate, glass, 0, 1.60, 0, .62, .62);
  screen.name = 'DSA · 悬吊铅玻璃防护屏'; screen.userData.dsaShield = true;
  for (let i = 0; i < 6; i++) rounded(plate, MAT.plasticGrey, -.27 + i * .108, 1.12, 0, .115, .31, .018, .012);
  link(plate, [-.19, 1.50, .025], [-.19, 1.50, .065], .012, MAT.steel);
  link(plate, [-.19, 1.50, .065], [.19, 1.50, .065], .014, MAT.plasticGrey);
  link(plate, [.19, 1.50, .065], [.19, 1.50, .025], .012, MAT.steel);
  g.add(plate); return g;
}

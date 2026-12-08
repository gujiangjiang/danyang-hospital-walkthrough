import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { block } from '../../../../render/geometry/mesh-primitives.js';
import { cylinder, rounded, tube } from '../../../../render/geometry/component-primitives.js';
import { wheels } from '../../mobility/caster-base.js';
import { sign } from '../../../signage/framed-sign.js';
import { part } from '../mark-part.js';

export function soiledBin({ grey = false } = {}) {
  const g = new THREE.Group(), material = grey ? MAT.plasticGrey : MAT.yellow;
  g.userData.sealedSoiledBin = { closed: true, casters: 4 };
  wheels(g, .29, .30, .035);
  rounded(g, material, 0, .365, 0, .38, .55, .39, .032);
  const lid = part(g, '完整闭合桶盖', 'soiledLid');
  rounded(lid, material, 0, .655, 0, .42, .048, .44, .025);
  cylinder(lid, MAT.darkMetal, 0, .64, -.218, .014, .25, 'x');
  tube(lid, [[-.065, .68, .02], [-.065, .715, .02], [.065, .715, .02], [.065, .68, .02]], .009, MAT.plasticDark);
  const pedal = part(g, '脚踏开盖踏板', 'binPedal');
  rounded(pedal, MAT.darkMetal, 0, .082, .225, .17, .024, .065, .008);
  for (const x of [-.20, .20]) block(g, MAT.plasticDark, x, .50, -.02, .018, .045, .12);
  sign(g, 0, .40, .201, 0, .27, .115, grey ? '污物周转' : '污物收集', '加盖存放', { theme: 'emergency' });
  return g;
}

import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { block } from '../../../../render/geometry/mesh-primitives.js';
import { cylinder, rounded, tube } from '../../../../render/geometry/component-primitives.js';
import { screen } from '../../../displays/equipment-screen.js';
import { wheels } from '../../mobility/caster-base.js';
import { surgicalVitalsMaterial } from '../../../../render/screens/surgical-vitals.js';

export function emergencyCart() {
  const g = new THREE.Group(); g.name = '抢救车'; wheels(g, .52, .42);
  rounded(g, MAT.plasticWhite, 0, .52, 0, .64, .75, .50);
  rounded(g, MAT.red, 0, .84, 0, .69, .09, .55);
  for (let i = 0; i < 5; i++) {
    rounded(g, i < 2 ? MAT.red : MAT.plasticGrey, 0, .25 + i * .12, .259, .56, .105, .025, .01);
    block(g, MAT.aluminium, 0, .26 + i * .12, .28, .20, .013, .019);
  }
  rounded(g, MAT.plasticWhite, 0, 1.01, .02, .43, .25, .26);
  screen(g, -.04, 1.035, .155, .27, .16, surgicalVitalsMaterial(), '抢救车 · 除颤监护屏');
  for (const x of [-.25, .25]) rounded(g, MAT.plasticDark, x, 1.015, .09, .045, .18, .065, .014);
  cylinder(g, MAT.plasticGrey, .39, .48, -.03, .071, .55);
  cylinder(g, MAT.greenAccent, .39, .78, -.03, .074, .035);
  tube(g, [[.39, .81, -.03], [.32, .91, -.07], [.31, .71, .02]], .008, MAT.plasticGrey);
  tube(g, [[-.31, .79, -.15], [-.40, .86, -.15], [-.40, .86, .16], [-.31, .79, .16]], .015, MAT.steel);
  return g;
}

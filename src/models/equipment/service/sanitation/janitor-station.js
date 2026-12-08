import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { block } from '../../../../render/geometry/mesh-primitives.js';
import { cylinder, rounded, tube } from '../../../../render/geometry/component-primitives.js';
import { sign } from '../../../signage/framed-sign.js';
import { part } from '../mark-part.js';

export function janitorStation() {
  const g = new THREE.Group();
  // The low mop basin and raised utility basin follow the two CAD sink bays.
  for (const [x, top] of [[-.30, .36], [.30, .80]]) {
    const basin = part(g, '洁具间独立清洗池', 'janitorBasin');
    const bottom = top - .23;
    block(basin, MAT.steel, x, bottom, 0, .54, .025, .52);
    for (const s of [-1, 1]) {
      block(basin, MAT.steel, x + s * .263, top - .11, 0, .022, .23, .54);
      block(basin, MAT.steel, x, top - .11, s * .26, .54, .23, .022);
      block(basin, MAT.steel, x + s * .274, top + .015, 0, .038, .025, .58);
      block(basin, MAT.steel, x, top + .015, s * .278, .58, .025, .032);
    }
    for (const s of [-1, 1]) for (const z of [-.23, .23]) {
      block(basin, MAT.steel, x + s * .24, bottom / 2, z, .028, bottom, .028);
      block(basin, MAT.plasticDark, x + s * .24, .018, z, .038, .03, .038);
    }
    cylinder(basin, MAT.darkMetal, x, bottom + .014, .04, .024, .003);
    tube(basin, [[x, bottom - .014, .04], [x + .15, Math.max(.06, bottom - .10), -.19],
      [x + .15, .025, -.19]], .016, MAT.plasticGrey);
    const tap = part(g, '清洗池独立墙出水龙头', 'janitorTap');
    tube(tap, [[x, top + .28, -.28], [x, top + .28, -.04], [x, top + .22, -.015]], .012, MAT.chrome);
    cylinder(tap, MAT.chrome, x, top + .28, -.275, .034, .022, 'z');
    block(tap, MAT.blueAccent, x, top + .32, -.18, .073, .014, .024);
  }
  block(g, MAT.plasticWhite, 0, .90, -.30, 1.20, 1.72, .025);
  const rack = part(g, '壁挂拖把卡夹架', 'mopRack');
  block(rack, MAT.aluminium, -.30, 1.73, -.268, .48, .07, .028);
  for (const x of [-.43, -.17]) {
    const mop = part(g, '悬挂拖把', 'mop');
    cylinder(mop, MAT.chrome, x, 1.22, -.22, .012, 1.30);
    cylinder(rack, MAT.plasticDark, x, 1.73, -.22, .025, .035);
    rounded(mop, MAT.plasticGrey, x, .57, -.22, .19, .055, .095, .010);
    for (let i = 0; i < 9; i++) cylinder(mop, MAT.bedSheet, x - .08 + i * .020, .48, -.22, .008, .15);
  }
  const bucket = part(g, '可提清洁桶', 'cleaningBucket');
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(.115, .09, .22, 24, 1, true), MAT.blueAccent);
  shell.position.set(.30, .12, .035); bucket.add(shell);
  cylinder(bucket, MAT.blueAccent, .30, .0075, .035, .09, .015);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(.115, .009, 6, 24), MAT.blueAccent);
  rim.rotation.x = Math.PI / 2; rim.position.set(.30, .23, .035); bucket.add(rim);
  tube(bucket, [[.185, .20, .035], [.195, .33, .035], [.30, .38, .035], [.405, .33, .035], [.415, .20, .035]], .006, MAT.chrome);
  sign(g, .30, 1.42, -.278, 0, .48, .11, '洁具清洗 · 分类悬挂', '', { theme: 'clinical' });
  return g;
}

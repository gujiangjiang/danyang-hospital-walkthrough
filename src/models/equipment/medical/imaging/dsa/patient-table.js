import * as THREE from 'three';
import { MAT } from '../../../../../render/materials/palette.js';
import { block } from '../../../../../render/geometry/mesh-primitives.js';
import { rounded, component, hose } from './instrument-parts.js';

export function table() {
  const g = new THREE.Group();
  rounded(g, MAT.plasticWhite, 0, .12, .66, .84, .24, 1.14, .13);
  component(rounded(g, MAT.plasticGrey, 0, .50, .66, .50, .56, .64, .07), '检查床升降柱');
  for (const y of [.34, .46, .58, .70]) rounded(g, MAT.aluminium, 0, y, .66, .54, .025, .68);
  component(rounded(g, MAT.plasticWhite, 0, .82, .66, .48, .15, .70, .045), '床板承托座');
  // A narrow radiolucent cantilever replaces the old wheeled surgical bed.
  const carbon = new THREE.MeshStandardMaterial({ color: 0x263238, roughness: .38, metalness: .12 });
  const cushion = new THREE.MeshStandardMaterial({ color: 0x284853, roughness: .57 });
  component(rounded(g, carbon, 0, .89, -.05, .60, .09, 2.72, .065), '碳纤维床板');
  component(rounded(g, cushion, 0, .953, -.05, .54, .045, 2.62), '检查床床垫');
  rounded(g, MAT.bedSheet, 0, 1.002, -1.12, .37, .065, .30);
  for (const side of [-1, 1]) {
    block(g, MAT.steel, side * .35, .92, .34, .028, .035, 1.48);
    if (side > 0) for (let i = 0; i < 8; i++) {
      rounded(g, MAT.plasticGrey, side * .38, .60, -.25 + i * .16, .025, .66, .17, .012);
      block(g, MAT.blueAccent, side * .395, .90, -.25 + i * .16, .010, .035, .17);
    }
  }
  const console = rounded(g, MAT.plasticWhite, .43, 1.03, .66, .22, .08, .30);
  console.rotation.z = -.22;
  block(g, MAT.screen, .44, 1.076, .66, .16, .012, .22);
  for (let i = 0; i < 3; i++) block(g, i === 2 ? MAT.red : MAT.plasticGrey, .43, 1.08, .58 + i * .08, .022, .018, .026);
  // The pedal is cabled to the plinth and stays inside the table footprint.
  rounded(g, MAT.plasticGrey, .40, .045, 1.01, .25, .06, .26);
  for (const x of [.34, .46]) rounded(g, MAT.plasticDark, x, .085, 1.01, .095, .025, .18, .015);
  hose(g, [[.40, .07, .88], [.36, .04, .73], [.30, .09, .69]], .009);
  return g;
}

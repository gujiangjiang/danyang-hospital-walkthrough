import * as THREE from 'three';
import { MAT } from '../../../../../render/materials/palette.js';
import { block } from '../../../../../render/geometry/mesh-primitives.js';
import { rounded, pivot, beam, hose, link } from './instrument-parts.js';
import { angiographyMaterial } from '../../../../../render/screens/angiography.js';

export function display(ceiling) {
  const g = new THREE.Group();
  g.userData.ceilingAttachment = 'medical';
  g.userData.fixtureMount = 'ceiling';
  rounded(g, MAT.plasticWhite, .40, ceiling - .035, -.50, .40, .07, .40);
  pivot(g, .40, ceiling - .17, -.50, .09, .24);
  beam(g, [.40, ceiling - .22, -.50], [.08, 2.68, -.28], .12, .14);
  pivot(g, .08, 2.68, -.28, .095, .18);
  beam(g, [.08, 2.68, -.28], [0, 2.58, 0], .10, .12);
  pivot(g, 0, 2.58, 0, .08, .17);
  block(g, MAT.aluminium, 0, 2.30, 0, .08, .55, .11);
  const screen = new THREE.Group(); screen.position.y = 1.94; screen.rotation.y = -Math.PI / 2;
  rounded(screen, MAT.plasticWhite, 0, 0, 0, 1.48, .92, .12);
  block(screen, MAT.plasticDark, 0, 0, .059, 1.41, .85, .009);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.38, .82), angiographyMaterial());
  face.position.z = .065; face.name = 'DSA悬吊影像屏面'; face.userData = { dsaDisplay: true, keepSeparate: true };
  screen.add(face); g.add(screen);
  // Rear bracket, service cable and lower repositioning handles all connect
  // to the actual panel, without a floating rod beside the screen.
  block(g, MAT.plasticGrey, .11, 2.01, 0, .15, .37, .45);
  hose(g, [[.40, ceiling - .15, -.60], [.19, 2.65, -.38], [.15, 2.20, -.15], [.12, 2.04, 0]], .018);
  for (const z of [-.55, .55]) {
    link(g, [-.04, 1.49, z], [-.04, 1.40, z], .014, MAT.steel);
    link(g, [-.04, 1.40, z], [-.11, 1.40, z], .018, MAT.plasticGrey);
  }
  return g;
}

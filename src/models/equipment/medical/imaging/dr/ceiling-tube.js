import * as THREE from 'three';
import { MAT } from '../../../../../render/materials/palette.js';
import { block } from '../../../../../render/geometry/mesh-primitives.js';
import { cylinder, rounded, tube } from '../../../../../render/geometry/component-primitives.js';
import { panelMaterial } from '../../../../../render/screens/equipment-panel.js';
import { screen } from '../../../../displays/equipment-screen.js';
import { trim } from './materials.js';
import { tubeHead } from './tube-head.js';

export function ceilingTube(ceiling) {
  const g = new THREE.Group(); g.name = 'DR · 吊轨球管';
  g.userData.ceilingAttachment = 'medical';
  const railHeight = ceiling - .105;
  for (const x of [-.66, .66]) {
    for (const z of [-1.42, 0, 1.42]) block(g, MAT.plasticGrey, x, ceiling - .032, z, .170, .064, .18);
    block(g, MAT.aluminium, x, railHeight, 0, .104, .085, 3.04);
    block(g, MAT.darkMetal, x, railHeight - .043, 0, .047, .013, 2.96);
    for (const z of [-1.50, 1.50]) block(g, MAT.plasticGrey, x, railHeight, z, .125, .096, .042);
    rounded(g, MAT.plasticWhite, x, railHeight - .051, 0, .198, .088, .345, .019);
  }
  for (const z of [-.130, .130]) {
    block(g, MAT.aluminium, 0, railHeight - .102, z, 1.53, .071, .111);
    block(g, MAT.darkMetal, 0, railHeight - .136, z, 1.44, .012, .034);
  }
  rounded(g, MAT.plasticGrey, 0, ceiling - .242, 0, .56, .108, .435, .026);
  rounded(g, MAT.plasticWhite, 0, ceiling - .308, 0, .622, .168, .488, .055);
  rounded(g, trim, 0, ceiling - .310, .245, .450, .032, .014, .005);
  cylinder(g, MAT.aluminium, 0, ceiling - .416, 0, .147, .068);
  tube(g, [[-.655, railHeight - .008, -.49], [-.649, railHeight - .161, -.41],
    [-.552, railHeight - .228, -.32], [-.340, railHeight - .233, -.28],
    [-.213, ceiling - .293, -.20]], .017, MAT.plasticGrey);

  const headY = 2.08, outerTop = ceiling - .445, outerBottom = headY + .375;
  rounded(g, MAT.plasticWhite, 0, (outerTop + outerBottom) / 2, 0, .259, outerTop - outerBottom, .236);
  rounded(g, MAT.plasticGrey, 0, outerBottom + .012, 0, .263, .025, .239, .008);
  rounded(g, MAT.plasticWhite, 0, headY + .321, 0, .207, .180, .188);
  rounded(g, MAT.aluminium, 0, headY + .238, 0, .158, .118, .152);

  const head = tubeHead(); head.position.y = headY;
  rounded(head, MAT.plasticWhite, 0, .206, 0, .446, .065, .142);
  for (const x of [-.207, .207]) {
    rounded(head, MAT.plasticWhite, x, .106, 0, .058, .231, .141);
    cylinder(head, MAT.aluminium, x, 0, 0, .080, .062, 'x');
  }
  const controls = new THREE.Group(); controls.position.set(-.106, .010, .148);
  rounded(controls, trim, 0, -.007, -.020, .286, .213, .065, .023);
  screen(controls, 0, .015, .011, .211, .125,
    panelMaterial('DR', ['摄影准备', '床位模式'], { color: '#95d6ed' }), 'DR · 球管触控屏');
  for (const [x, material] of [[-.079, MAT.plasticWhite], [0, MAT.ledGreen], [.079, MAT.plasticWhite]])
    cylinder(controls, material, x, -.078, .017, .011, .014, 'z', 12);
  head.add(controls);
  tube(head, [[.119, .475, -.034], [.219, .411, -.062], [.288, .265, -.096],
    [.313, .114, -.062], [.250, .038, -.017], [.217, .020, 0]], .021, MAT.plasticGrey);
  g.add(head);
  return g;
}

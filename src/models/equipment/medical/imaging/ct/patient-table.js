import * as THREE from 'three';
import { MAT } from '../../../../../render/materials/palette.js';
import { block } from '../../../../../render/geometry/mesh-primitives.js';
import { component } from '../../../../../render/geometry/finish-model.js';
import { rounded, tube } from '../../../../../render/geometry/component-primitives.js';
import { TURN } from '../../../../../spaces/imaging/ct/assemble.js';
import { satin } from './gantry.js';

const pad = new THREE.MeshStandardMaterial({ color: 0x647986, roughness: .60 });

function deckLayer(group, shape, material, y, depth, widthScale = 1) {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelSize: .009, bevelThickness: .009, bevelSegments: 3, curveSegments: 20,
  });
  geometry.rotateX(TURN); geometry.translate(0, y, 0);
  const mesh = new THREE.Mesh(geometry, material); mesh.scale.x = widthScale; group.add(mesh);
  return mesh;
}

export function table() {
  const g = new THREE.Group(); g.name = 'CT · 升降检查床';
  rounded(g, MAT.darkMetal, 0, .034, 1.923, .667, .068, 1.674, .021);
  rounded(g, satin, 0, .074, 1.932, .712, .086, 1.714, .025);
  rounded(g, MAT.plasticWhite, 0, .131, 1.948, .713, .067, 1.667, .022);
  for (const [y, height, width, length] of [[.222, .127, .636, 1.256], [.355, .147, .594, 1.185],
    [.492, .136, .553, 1.086], [.622, .139, .518, .996], [.730, .091, .470, .941]]) {
    rounded(g, MAT.plasticWhite, 0, y, 1.940, width, height, length, .043);
    rounded(g, MAT.plasticGrey, 0, y - height / 2 + .004, 1.940, width - .027, .018, length - .026, .005);
  }

  const cradle = new THREE.Shape();
  cradle.moveTo(-.260, .565);
  cradle.quadraticCurveTo(-.324, .740, -.336, 1.115);
  cradle.lineTo(-.357, 2.780);
  cradle.bezierCurveTo(-.360, 3.016, -.293, 3.258, 0, 3.292);
  cradle.bezierCurveTo(.293, 3.258, .360, 3.016, .357, 2.780);
  cradle.lineTo(.336, 1.115);
  cradle.quadraticCurveTo(.324, .740, .260, .565);
  cradle.quadraticCurveTo(0, .532, -.260, .565); cradle.closePath();
  deckLayer(g, cradle, MAT.plasticWhite, .836, .071, .96);
  deckLayer(g, cradle, satin, .867, .029);
  deckLayer(g, cradle, MAT.plasticWhite, .911, .042, .989);

  const mattress = new THREE.Shape();
  mattress.moveTo(-.175, .488);
  mattress.quadraticCurveTo(0, .466, .175, .488);
  mattress.quadraticCurveTo(.225, .555, .239, .741);
  mattress.lineTo(.259, 2.640);
  mattress.quadraticCurveTo(.255, 2.950, 0, 3.077);
  mattress.quadraticCurveTo(-.255, 2.950, -.259, 2.640);
  mattress.lineTo(-.239, .741);
  mattress.quadraticCurveTo(-.225, .555, -.175, .488); mattress.closePath();
  component(deckLayer(g, mattress, pad, .937, .028), 'CT · 碳纤维承托床板');

  rounded(g, MAT.plasticGrey, 0, .959, .706, .410, .063, .275, .020);
  rounded(g, MAT.corianBlue, 0, .989, .706, .364, .030, .233, .009);
  tube(g, [[-.215, .924, 3.073], [-.183, .979, 3.146], [-.098, 1.006, 3.184],
    [.098, 1.006, 3.184], [.183, .979, 3.146], [.215, .924, 3.073]], .023, MAT.plasticWhite);
  for (const side of [-1, 1]) {
    block(g, MAT.plasticDark, side * .309, .816, 1.785, .018, .022, 1.74);
    for (const z of [2.452, 2.592]) rounded(g, MAT.plasticDark, side * .233, .172, z, .132, .019, .112, .006);
  }
  return g;
}

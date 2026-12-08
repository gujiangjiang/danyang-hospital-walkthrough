import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { block } from '../../../../render/geometry/mesh-primitives.js';
import { component } from '../../../../render/geometry/finish-model.js';
import { cylinder, link, rounded, tube } from '../../../../render/geometry/component-primitives.js';
import { brushed, rearShell } from '../../../furniture/seating/infusion-chair.js';

const fluid = new THREE.MeshStandardMaterial({ color: 0xcee7e8, transparent: true, opacity: .56, roughness: .22 });

const bagShell = new THREE.MeshStandardMaterial({ color: 0xe7f1ec, transparent: true, opacity: .48, roughness: .25, depthWrite: false });

export const clearTube = new THREE.MeshStandardMaterial({ color: 0xb6ccca, roughness: .4 });

export function hook(g, angle, height, reach) {
  const p = (r, y) => [Math.cos(angle) * r, y, Math.sin(angle) * r];
  const points = [p(.012, height), p(.11, height), p(reach - .018, height), p(reach + .016, height - .025),
    p(reach + .021, height - .060), p(reach, height - .090), p(reach - .032, height - .097),
    p(reach - .058, height - .077), p(reach - .059, height - .047)];
  const mesh = component(tube(g, points, .0095, brushed), '回弯防脱挂钩', 'ivHookPart');
  mesh.userData.ivHook = { angle, height, reach };
  cylinder(g, rearShell, Math.cos(angle) * (reach - .059), height - .046,
    Math.sin(angle) * (reach - .059), .012, .020);
}

export function hangBag(g, x, hanger) {
  const loop = new THREE.Mesh(new THREE.TorusGeometry(.020, .004, 6, 16), MAT.plasticWhite);
  loop.position.set(x, hanger + .006, 0); loop.rotation.y = Math.PI / 2; g.add(loop);
  component(loop, '吊袋挂环', 'ivLoop');
  link(g, [x, hanger - .012, 0], [x, hanger - .043, 0], .026, .016, MAT.plasticWhite);
  rounded(g, bagShell, x, hanger - .18, 0, .14, .28, .055, .024);
  rounded(g, fluid, x, hanger - .205, 0, .119, .185, .038, .018);
  rounded(g, MAT.plasticWhite, x + .001, hanger - .16, .029, .087, .075, .0015, .001);
  for (let j = 0; j < 3; j++) block(g, MAT.plasticGrey, x, hanger - .14 - j * .018, .031, .055, .003, .001);
  cylinder(g, MAT.plasticWhite, x, hanger - .336, 0, .009, .034);
  cylinder(g, bagShell, x, hanger - .40, 0, .015, .085);
  cylinder(g, fluid, x, hanger - .423, 0, .012, .025);
  g.userData.ivBag = { hook: 0, loop: [x, hanger + .006, 0], bottom: hanger - .44 };
}

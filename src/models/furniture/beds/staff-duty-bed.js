import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { finish } from '../../../render/materials/finishes.js';
import { block } from '../../../render/geometry/mesh-primitives.js';
import { finishEquipment } from '../../../render/geometry/finish-model.js';

// Shared ordinary rest bed, without patient-bed rails, controls or casters.
export function dutyBed(width = .884, length = 2.02) {
  const rest = new THREE.Group();
  rest.userData.staffBed = { width, length, domestic: true };
  block(rest, finish.greige, 0, .22, 0, .87, .39, 1.99);
  for (const x of [-.34, .34]) for (const z of [-.82, .82])
    block(rest, MAT.darkMetal, x, .018, z, .085, .036, .085);
  block(rest, MAT.bedSheet, 0, .443, 0, .86, .13, 1.94);
  block(rest, MAT.laminate, 0, .42, -.98, .882, .72, .065);
  block(rest, MAT.bedSheet, 0, .526, -.72, .71, .09, .33);
  block(rest, MAT.blanket, 0, .521, .21, .842, .046, 1.29);
  rest.scale.set(width / .884, 1, length / 2.02);
  return finishEquipment(rest);
}

import * as THREE from 'three';
import { MAT } from './materials.js';
import { finish } from './finishes.js';
import { block } from './geometry.js';
import { finishEquipment } from './clinical-models.js';

// Shared ordinary rest bed, without patient-bed rails, controls or casters.
export function dutyBed(width = .884, length = 2.02) {
  const rest = new THREE.Group();
  rest.userData.staffBed = { width, length, domestic: true };
  block(rest, finish.greige, 0, .22, 0, .87, .39, 1.99);
  block(rest, MAT.bedSheet, 0, .443, 0, .86, .13, 1.94);
  block(rest, MAT.laminate, 0, .42, -.98, .882, .72, .065);
  block(rest, MAT.bedSheet, 0, .526, -.72, .71, .09, .33);
  block(rest, MAT.blanket, 0, .521, .21, .842, .046, 1.29);
  rest.scale.set(width / .884, 1, length / 2.02);
  return finishEquipment(rest);
}

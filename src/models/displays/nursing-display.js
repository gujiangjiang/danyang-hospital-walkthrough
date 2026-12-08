import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { finish } from '../../render/materials/finishes.js';
import { rounded } from '../../render/geometry/component-primitives.js';

export function nursingDisplay(width, material) {
  const display = new THREE.Group();
  display.name = '护理信息大屏';
  const height = width * 9 / 16;
  rounded(display, finish.teal, 0, 0, -.017, width + .12, height + .10, .055, .025);
  rounded(display, MAT.darkMetal, 0, 0, .011, width + .04, height + .04, .041, .016);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  screen.position.z = .033;
  screen.userData.nurseScreen = true;
  display.add(screen);
  return display;
}

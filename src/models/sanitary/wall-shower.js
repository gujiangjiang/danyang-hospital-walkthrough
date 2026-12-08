import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { cylinder, tube } from '../../render/geometry/component-primitives.js';

export function wallShower() {
  const group = new THREE.Group();
  cylinder(group, MAT.chrome, 0, 1.16, .012, .045, .025, 'z');
  tube(group, [[0, 1.16, .025], [0, 1.98, .025]], .012, MAT.chrome);
  tube(group, [[0, 1.98, .025], [0, 2.10, .13], [0, 2.10, .28]], .012, MAT.chrome);
  const head = cylinder(group, MAT.chrome, 0, 2.075, .28, .080, .022);
  head.rotation.x = .22;
  tube(group, [[.03, 1.16, .03], [.13, .76, .07], [.20, 1.30, .025]], .008, MAT.chrome);
  block(group, MAT.corian, -.14, 1.10, .075, .14, .023, .13);
  return group;
}

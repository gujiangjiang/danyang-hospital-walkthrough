import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { cylinder, rounded } from '../../../../render/geometry/component-primitives.js';
import { component } from '../../../../render/geometry/finish-model.js';

// 100 mm medical twin caster: the stem, swivel, fork and axle form one
// continuous load path. Local +z is the trailing side of the swivel.
export function cartCaster(group, x, z, { yaw = 0, brake = false } = {}) {
  const caster = new THREE.Group();
  caster.userData.cartCaster = { diameter: .10, brake, twin: true };
  cylinder(caster, MAT.chrome, 0, .165, 0, .010, .050);
  cylinder(caster, MAT.aluminium, 0, .137, 0, .027, .024);
  rounded(caster, MAT.plasticWhite, 0, .115, .010, .091, .025, .066, .010);
  for (const side of [-1, 1]) {
    rounded(caster, MAT.plasticWhite, side * .041, .086, .015, .013, .062, .060, .009);
    cylinder(caster, MAT.rubber, side * .023, .050, .017, .050, .025, 'x', 20);
    cylinder(caster, MAT.plasticGrey, side * .036, .050, .017, .029, .003, 'x', 20);
    cylinder(caster, MAT.aluminium, side * .038, .050, .017, .011, .004, 'x', 16);
  }
  cylinder(caster, MAT.chrome, 0, .050, .017, .007, .087, 'x', 12);
  if (brake) {
    rounded(caster, MAT.darkMetal, 0, .112, .064, .052, .016, .059, .005);
    for (const at of [.052, .064, .076]) rounded(caster, MAT.rubber, 0, .122, at, .042, .004, .003, .001);
  }
  caster.position.set(x, 0, z); caster.rotation.y = yaw;
  group.add(component(caster, brake ? '双轮脚轮与制动踏板' : '万向双轮脚轮', 'cartPart'));
  return caster;
}

import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { rounded } from '../../render/geometry/component-primitives.js';
import { component } from '../../render/geometry/finish-model.js';

export function screen(group, x, y, z, w, h, material, name = '设备显示屏') {
  rounded(group, MAT.plasticWhite, x, y, z - .029, w + .052, h + .052, .065, .018);
  block(group, MAT.plasticDark, x, y, z + .004, w + .014, h + .014, .006);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  face.position.set(x, y, z + .009); group.add(face); component(face, name);
  return face;
}

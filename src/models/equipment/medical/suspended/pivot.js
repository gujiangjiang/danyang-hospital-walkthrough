import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { cylinder } from '../../../../render/geometry/component-primitives.js';

export function pivot(group, point, radius = .075, height = .13, axis = 'y') {
  const node = new THREE.Group(); node.position.set(...point); group.add(node);
  cylinder(node, MAT.plasticWhite, 0, 0, 0, radius, height, axis);
  cylinder(node, MAT.aluminium, 0, 0, 0, radius * .67, height + .008, axis);
  return node;
}

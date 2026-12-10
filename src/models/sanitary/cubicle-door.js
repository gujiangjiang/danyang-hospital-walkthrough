import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { cylinder, rounded } from '../../render/geometry/component-primitives.js';

export const CUBICLE_POST_FOOT = .046;
export const CUBICLE_DOOR_THICKNESS = .025;
export const CUBICLE_DOOR_END_GAPS = .035;

// The door starts at the hinge post and extends along local +X. The post
// stands on the floor even though the wet-area leaf has a drainage gap.
export function cubicleDoor(width) {
  const door = new THREE.Group();
  const shoe = block(door, MAT.steel, 0, .010, 0, CUBICLE_POST_FOOT, .020, CUBICLE_POST_FOOT);
  shoe.name = '隔间门 · 落地底座';
  block(door, MAT.aluminium, 0, .97, 0, .036, 1.92, .036).name = '隔间门 · 铰链立柱';
  rounded(door, MAT.laminate, width / 2, 1.015, 0, width - CUBICLE_DOOR_END_GAPS,
    1.79, CUBICLE_DOOR_THICKNESS, .005);
  for (const y of [.39, 1.62]) {
    block(door, MAT.steel, .023, y, .014, .058, .066, .019);
    cylinder(door, MAT.chrome, .018, y, .028, .008, .080);
  }
  for (const side of [-1, 1]) rounded(door, MAT.steel, width - .081, 1.06, side * .022, .028, .095, .025, .005);
  return door;
}

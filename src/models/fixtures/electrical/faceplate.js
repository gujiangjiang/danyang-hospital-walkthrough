import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { rounded } from '../../../render/geometry/component-primitives.js';

export const ELECTRICAL_PLATE = .086;

// Local z = 0 is the mounting plane; the installed face points toward +Z.
export function faceplate(name, kind) {
  const group = new THREE.Group();
  group.name = name;
  group.userData.electricalFixture = kind;
  rounded(group, MAT.plasticGrey, 0, 0, .0015, ELECTRICAL_PLATE, ELECTRICAL_PLATE, .003, .002, 1);
  rounded(group, MAT.plasticWhite, 0, 0, .0055, .084, .084, .008, .003, 1);
  return group;
}

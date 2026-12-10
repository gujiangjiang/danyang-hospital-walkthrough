import { MAT } from '../../../render/materials/palette.js';
import { rounded } from '../../../render/geometry/component-primitives.js';
import { block } from '../../../render/geometry/mesh-primitives.js';
import { reusableModel } from '../../../render/resources.js';
import { faceplate } from './faceplate.js';

export function lightSwitch() {
  return reusableModel('wall-light-switch', () => {
    const group = faceplate('墙面照明开关', 'switch');
    rounded(group, MAT.plasticGrey, 0, 0, .0095, .058, .062, .002, .001, 1);
    const rocker = rounded(group, MAT.laminate, 0, 0, .013, .054, .058, .006, .002, 1);
    rocker.rotation.x = -.085;
    block(group, MAT.plasticGrey, 0, -.016, .0176, .012, .002, .001);
    return group;
  });
}

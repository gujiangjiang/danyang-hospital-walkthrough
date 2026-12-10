import { MAT } from '../../../render/materials/palette.js';
import { rounded } from '../../../render/geometry/component-primitives.js';
import { block } from '../../../render/geometry/mesh-primitives.js';
import { reusableModel } from '../../../render/resources.js';
import { faceplate } from './faceplate.js';

export function wallPowerOutlet({ covered = false } = {}) {
  return reusableModel(`wall-power-outlet:${covered}`, () => {
    const group = faceplate(covered ? '带盖墙面电源插座' : '五孔电源插座', 'power');
    for (const side of [-1, 1]) {
      block(group, MAT.black, side * .009, .017, .0097, .0035, .0105, .0007);
      const slot = block(group, MAT.black, side * .012, -.020, .0097, .004, .011, .0007);
      slot.rotation.z = -side * Math.PI / 6;
    }
    block(group, MAT.black, 0, -.006, .0097, .004, .012, .0007);
    if (covered) {
      rounded(group, MAT.plasticGrey, 0, -.001, .012, .067, .068, .006, .002, 1);
      rounded(group, MAT.laminate, 0, -.003, .016, .063, .060, .007, .002, 1);
      block(group, MAT.plasticGrey, 0, .031, .015, .046, .007, .008);
      block(group, MAT.plasticWhite, 0, -.032, .018, .019, .005, .006);
    }
    return group;
  });
}

import { block } from '../../render/geometry/mesh-primitives.js';

export const LIFT_HEIGHT = 2.42;

export function slidingPanels(group, width, z, height, material) {
  return [-1, 1].map(s => {
    const mesh = block(group, material, s * width / 4, height / 2, z, width / 2 - .006, height - .025, .065);
    return { mesh, s, width };
  });
}

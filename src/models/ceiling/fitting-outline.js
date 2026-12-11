import { rectangle } from '../../scene/spatial/polygons.js';

function circle(x, z, diameter) {
  return Array.from({ length: 24 }, (_, i) => {
    const a = i * Math.PI / 12;
    return [x + diameter / 2 * Math.cos(a), z + diameter / 2 * Math.sin(a)];
  });
}

export function fittingOutline({ kind, x, z, w, d, yaw }, inset = 0) {
  return kind === 'downlight' || kind === 'chandelier' || kind.startsWith('wash-')
    ? circle(x, z, w - 2 * inset) : rectangle(x, z, w - 2 * inset, d - 2 * inset, yaw);
}

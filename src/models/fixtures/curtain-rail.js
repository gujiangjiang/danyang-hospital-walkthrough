import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { block, prism } from '../../render/geometry/mesh-primitives.js';
import { cylinder } from '../../render/geometry/component-primitives.js';
import { MAT } from '../../render/materials/palette.js';

export const CURTAIN_RAIL_DROP = .114;

export function curtainRailEdge(path, offset) {
  const steps = Math.ceil(path.getLength() / .045);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const p = path.getPoint(t), tangent = path.getTangent(t);
    return [p.x + tangent.y * offset, p.y - tangent.x * offset];
  });
}

export function addCurtainRail(group, ceiling, { edge, stops, supports, width = .054, plate = .072 }) {
  const top = ceiling - .083, bottom = ceiling - CURTAIN_RAIL_DROP;
  const half = width / 2;
  const strip = (lo, hi) => [[...edge(hi), ...edge(lo).reverse()]];
  // One continuous aluminium channel, with two lips framing the runner slot.
  for (const [lo, hi, lowY, highY] of [[-half, half, top - .019, top],
    [-half + .001, -.008, bottom, top - .019], [.008, half - .001, bottom, top - .019]]) {
    const profile = prism(group, strip(lo, hi), lowY, highY, MAT.aluminium);
    profile.geometry = toCreasedNormals(profile.geometry, Math.PI / 6);
  }
  for (const [x, z, yaw = 0] of stops) {
    block(group, MAT.plasticGrey, x, (top + bottom) / 2, z, width + .002, .034, .014, yaw);
  }
  for (const [x, z] of supports) {
    block(group, MAT.aluminium, x, ceiling - .004, z, plate, .008, plate);
    cylinder(group, MAT.aluminium, x, ceiling - .046, z, .010, .086, 'y', 12);
  }
}

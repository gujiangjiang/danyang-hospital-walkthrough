import * as THREE from 'three';
import { surface } from '../../render/geometry/mesh-primitives.js';
import { polygonEdges, rectangle } from '../../scene/spatial/polygons.js';
import { STOREY } from '../../data/floor-levels.js';
import { sides } from '../structure/wall-faces.js';
import { skinTop } from '../structure/level-height.js';

export function openingFootprint(edge, depth, facade, jambs = [], miter) {
  const polygon = [rectangle(edge.x, edge.z, edge.length, depth, edge.yaw)];
  // Opening centres/depths and wall outlines are rounded independently in
  // the CAD extract. Use the actual window jamb corner within the 2 mm
  // precision first, since the facade's simplified line can miss a diagonal
  // jamb tip and expose a sliver of its end face.
  const boundary = polygonEdges(facade);
  for (const [index, point] of polygon[0].entries()) {
    const joint = index === 0 || index === 3 ? miter?.start : miter?.end;
    if (joint) {
      point.splice(0, 2, ...joint[index < 2 ? 0 : 1]);
      continue;
    }
    let nearest = .002 ** 2, joined;
    for (const [x, z] of jambs) {
      const distance = (point[0] - x) ** 2 + (point[1] - z) ** 2;
      if (distance < nearest) { nearest = distance; joined = [x, z]; }
    }
    if (joined) { point.splice(0, 2, ...joined); continue; }
    for (const [a, b] of boundary) {
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const t = THREE.MathUtils.clamp(((point[0] - a[0]) * dx + (point[1] - a[1]) * dz)
        / (dx * dx + dz * dz || 1), 0, 1);
      const x = a[0] + dx * t, z = a[1] + dz * t;
      const distance = (point[0] - x) ** 2 + (point[1] - z) ** 2;
      if (distance < nearest) { nearest = distance; joined = [x, z]; }
    }
    if (joined) point.splice(0, 2, ...joined);
  }
  return polygon;
}

export function cladOpening(group, material, polygon, low, high, facade, stairLevel) {
  if (high <= low) return;
  sides(group, polygon, low, high, material, facade, skinTop, stairLevel);
  // Shaft heads meet the next storey's slab/wall. A cap on that shared
  // plane would also cover its finished doorway floor and flicker in motion.
  if (high !== STOREY) surface(group, polygon, high, material);
  surface(group, polygon, low, material, 1, true);
}

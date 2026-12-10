import stairs from '../../data/config/stairs.json';
import { STOREY } from '../../data/floor-levels.js';
import { verticalFace } from '../../render/geometry/mesh-primitives.js';
import { MAT } from '../../render/materials/palette.js';
import { facadeSegments, inPolygon, polygonEdges } from '../../scene/spatial/polygons.js';
import { stairEnclosure } from './stair-enclosure.js';

export const SLAB_THICKNESS = .29;
export const LANDING_CEILING_DROP = .14;

export function buildStairCeilingJunctions(group, floor, polygons) {
  const high = STOREY - SLAB_THICKNESS - LANDING_CEILING_DROP;
  if (floor.ceiling >= high) return;
  for (const stair of stairs) {
    if (floor.id < (stair.firstFloor ?? 0)) continue;
    const ring = stairEnclosure(stair, floor.id);
    const [west, north] = ring[0], south = ring.at(-1)[1];
    for (const polygon of polygons) for (const [a, b] of polygonEdges(polygon)) {
      if (Math.abs(a[0] - west) > .00001 || Math.abs(b[0] - west) > .00001) continue;
      const lowZ = Math.max(north, Math.min(a[1], b[1])), highZ = Math.min(south, Math.max(a[1], b[1]));
      if (highZ - lowZ < .00001 || !inPolygon(polygon, west - .002, (lowZ + highZ) / 2)) continue;
      // Only the shared, exposed edge needs a drop panel. Keep existing CAD
      // walls and columns, and leave the approach below the ceiling open.
      let faces = [{ a: [west, highZ], b: [west, lowZ] }];
      for (const solid of [...floor.walls, ...floor.columns])
        faces = faces.flatMap(face => facadeSegments(face.a, face.b, solid).filter(part => part.outside));
      for (const { a, b } of faces)
        verticalFace(group, MAT.wall, a, b, floor.ceiling, floor.ceiling, high, high);
    }
  }
}

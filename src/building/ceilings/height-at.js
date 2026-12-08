import { inPolygon } from '../../scene/spatial/polygons.js';

export function ceilingHeight(floor, x, z) {
  return floor.id === 1 && inPolygon([floor.atrium], x, z) ? 7.5 : floor.ceiling;
}

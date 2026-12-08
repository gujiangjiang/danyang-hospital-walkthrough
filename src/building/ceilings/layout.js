import plans from '../../data/generated/ceiling-plans.json';
import { inPolygon } from '../../scene/spatial/polygons.js';

export const ATRIUM_CEILING = 7.54;

export function ceilingFittings(zone) {
  const angle = zone.angle ?? 0;
  const c = Math.cos(angle), s = Math.sin(angle);
  return zone.fixtures.map(([kind, u, v, w, d]) => ({ kind, x: u * c - v * s, z: u * s + v * c, w, d, yaw: -angle }));
}

export function ceilingZoneAt(floorId, x, z) {
  return plans[floorId - 1]?.zones.find(zone => zone.polygons.some(polygon => inPolygon(polygon, x, z)));
}

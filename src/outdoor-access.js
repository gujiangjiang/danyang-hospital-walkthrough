import { inPolygon } from './geometry.js';

const surfaces = new WeakMap();
export const COURT_PLANTERS = [[10.03, 23.75, 1.53, 4.68], [13.25, 26.62, 3.40, 1.55], [10.10, 19.50, 1.39, 3.08]];
export const COURT_BENCHES = [22.01, 25.1];

// The model, map and navigation all use the extracted outdoor surfaces.
export function outdoorSurfaces(floor) {
  if (!surfaces.has(floor)) surfaces.set(floor, (floor.exteriorAccess ?? []).flatMap(access => [
      ...access.platform.map(polygon => ({ polygon, y: access.y })),
      ...access.steps,
      access.landing,
    ]).concat(floor.exteriorPlazas ?? []));
  return surfaces.get(floor);
}

export function surfaceHeight(surface, x, z) {
  return surface.y + (surface.grade ? (x - surface.origin[0]) * surface.grade[0]
    + (z - surface.origin[1]) * surface.grade[1] : 0);
}

export function outdoorHeight(floor, x, z) {
  const surface = outdoorSurfaces(floor).find(p => inPolygon(p.polygon, x, z));
  return surface ? surfaceHeight(surface, x, z) + floor.y : null;
}

export function outdoorClear(floor, x, z, currentY, radius = .235) {
  const height = (a, b) => outdoorHeight(floor, a, b)
    ?? (floor.slab.some(p => inPolygon(p, a, b)) ? floor.y : null);
  const y = height(x, z);
  if (y === null || Math.abs(y - currentY) > .245) return false;
  // Check the feet around exposed edges, while allowing each original riser.
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    const nearby = height(x + radius * Math.cos(angle), z + radius * Math.sin(angle));
    if (nearby === null || Math.abs(nearby - y) > .245) return false;
  }
  return true;
}

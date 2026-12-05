import { inPolygon } from './geometry.js';

const surfaces = new WeakMap();

// The model, map and navigation all use the extracted outdoor surfaces.
export function outdoorSurfaces(floor) {
  if (!surfaces.has(floor)) surfaces.set(floor, (floor.exteriorAccess ?? []).flatMap(access => [
      ...access.platform.map(polygon => ({ polygon, y: access.y })),
      ...access.steps,
      access.landing,
    ]));
  return surfaces.get(floor);
}

export function outdoorHeight(floor, x, z) {
  const surface = outdoorSurfaces(floor).find(p => inPolygon(p.polygon, x, z));
  return surface ? surface.y + floor.y : null;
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

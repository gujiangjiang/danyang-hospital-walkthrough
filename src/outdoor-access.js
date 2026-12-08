import { inPolygon, polygonEdges, rectangle, span } from './scene/spatial/polygons.js';

const surfaces = new WeakMap();
// Existing preview paving must support both the distant collision envelope
// and the detailed floor, as well as the map and walking-height lookup.
const entranceAprons = [[17.35, 45.1, 13.2, 3.6], [6.5, 40.85, 5.65, 3.2]]
  .map(([x, z, w, d], index) => ({
    id: index ? 'emergency-west-apron' : 'emergency-main-apron',
    name: index ? '急诊西侧室外平台' : '急诊大门外平台', kind: 'hall',
    polygon: [rectangle(x, z, w, d)], y: -.021, paving: true,
    preview: '沿用既有室外铺地预览范围',
  }));
export const COURT_PLANTERS = [[10.03, 23.75, 1.53, 4.68], [13.25, 26.62, 3.40, 1.55], [10.10, 19.50, 1.39, 3.08]];
export const COURT_BENCHES = [22.01, 25.1];

// The model, map and navigation share the measured surfaces and preview aprons.
export function outdoorSurfaces(floor) {
  if (!surfaces.has(floor)) surfaces.set(floor, (floor.exteriorAccess ?? []).flatMap(access => [
      ...access.platform.map(polygon => ({ polygon, y: access.y })),
      ...access.steps,
      access.landing,
    ]).concat(floor.exteriorPlazas ?? [], floor.id === 1 ? entranceAprons : [],
      floor.openColonnade ? [{ id: 'eicu-terrace', name: '三楼室外平台', kind: 'balcony',
        polygon: floor.openColonnade.deck, y: 0, ground: true },
      { id: 'eicu-terrace-threshold', name: '平台门槛', kind: 'balcony',
        polygon: [rectangle(15.10, 39.72, 1.00, .12)], y: 0, ground: true }] : []));
  return surfaces.get(floor);
}

export function surfaceHeight(surface, x, z) {
  return surface.y + (surface.grade ? (x - surface.origin[0]) * surface.grade[0]
    + (z - surface.origin[1]) * surface.grade[1] : 0);
}

// Split at every shared edge, including T-junctions such as the 8 m ramp
// meeting the wider entrance platform. Only the higher deck owns the riser;
// equal-height neighbours have no internal wall between their top surfaces.
export function outdoorEdges(deck, decks) {
  const result = [];
  for (const [a, b] of polygonEdges(deck.polygon)) {
    const edge = span(a, b);
    if (edge.length < 1e-6) continue;
    const cuts = [0, edge.length];
    for (const other of decks) {
      if (other === deck) continue;
      for (const [c, d] of polygonEdges(other.polygon)) {
        if ([c, d].some(p => Math.abs((p[0] - a[0]) * edge.dz - (p[1] - a[1]) * edge.dx) > 1e-6)) continue;
        for (const p of [c, d]) {
          const at = (p[0] - a[0]) * edge.dx + (p[1] - a[1]) * edge.dz;
          if (at > 1e-6 && at < edge.length - 1e-6) cuts.push(at);
        }
      }
    }
    cuts.sort((x, z) => x - z);
    const point = t => [a[0] + edge.dx * t, a[1] + edge.dz * t];
    for (let i = 1; i < cuts.length; i++) {
      const start = cuts[i - 1], end = cuts[i];
      if (end - start < 1e-6) continue;
      const [x, z] = point((start + end) / 2);
      const neighbour = decks.find(other => other !== deck
        && inPolygon(other.polygon, x - edge.dz * .0001, z + edge.dx * .0001));
      const from = point(start), to = point(end);
      if (neighbour) {
        const da = surfaceHeight(deck, ...from) - surfaceHeight(neighbour, ...from);
        const db = surfaceHeight(deck, ...to) - surfaceHeight(neighbour, ...to);
        // Two grades may cross along a common edge. Split at that crossing
        // so neither side creates an inverted or overlapping triangle.
        if (da * db < -1e-12) {
          const middle = point(start + (end - start) * da / (da - db));
          result.push({ a: from, b: middle, neighbour }, { a: middle, b: to, neighbour });
          continue;
        }
      }
      result.push({ a: from, b: to, neighbour });
    }
  }
  return result;
}

export function outdoorSurfaceAt(floor, x, z) {
  // Aprons extend underneath the original slab at the threshold. Indoor
  // support and room labels stay indoors until the feet actually leave it.
  if (floor.slab.some(p => inPolygon(p, x, z))) return null;
  return outdoorSurfaces(floor).find(p => inPolygon(p.polygon, x, z)) ?? null;
}

export function outdoorHeight(floor, x, z) {
  const surface = outdoorSurfaceAt(floor, x, z);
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

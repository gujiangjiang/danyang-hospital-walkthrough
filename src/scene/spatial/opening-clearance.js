import { rectangle, span } from './polygons.js';

// Convex footprints, including rotated and off-centre equipment. Checking
// centres alone misses a bed end or the chair behind a consultation desk.
export function footprintsOverlap(a, b) {
  return [a, b].every(ring => ring.every((p, i) => {
    const q = ring[(i + 1) % ring.length];
    const nx = p[1] - q[1], nz = q[0] - p[0];
    const project = points => points.map(([x, z]) => x * nx + z * nz);
    const aa = project(a), bb = project(b);
    return Math.max(...aa) > Math.min(...bb) + 1e-7
      && Math.max(...bb) > Math.min(...aa) + 1e-7;
  }));
}

export function openingClearances(floor) {
  return [...floor.doors, ...(floor.passages || [])].map(item => {
    const edge = span(item.a, item.b);
    const halfDepth = Math.max(item.depth || .18, item.thresholdDepth || 0) / 2;
    const sliding = ['auto', 'slide'].includes(item.type);
    const share = item.pair ? Math.max(item.split ?? .5, 1 - (item.split ?? .5)) : 1;
    const swing = item.type && !sliding ? (edge.length - .049) * share + .10 : 0;
    // Reserve the entire opening and 0.5 m of approach on each side (more
    // than the 0.47 m walking diameter). On
    // the swing side also reserve the full projection of the longest leaf.
    const back = Math.max(halfDepth + .5, item.swing < 0 ? swing : 0);
    const front = Math.max(halfDepth + .5, item.swing > 0 ? swing : 0);
    const offset = (front - back) / 2;
    return { ...edge, item, polygon: rectangle(edge.x - edge.dz * offset,
      edge.z + edge.dx * offset, edge.length - .075, front + back, edge.yaw) };
  });
}

export function blocksOpening(footprint, clearances) {
  return clearances.some(opening => footprintsOverlap(footprint, opening.polygon));
}

import { polygonEdges, rectangle, span } from './scene/spatial/polygons.js';

// Patient beds use local -Z as the head end. Measure against actual CAD
// wall/column faces, including masonry beneath windows, rather than assuming
// a room label or a shortened collision sample is the finished head wall.
export function patientHeadWall(floor, x, z, yaw) {
  const nx = -Math.sin(yaw), nz = -Math.cos(yaw);
  const solids = [...floor.walls, ...floor.columns, ...(floor.glassPartitions || []),
    ...floor.windows.map(window => { const edge = span(window.a, window.b);
      return [rectangle(edge.x, edge.z, edge.length, window.depth, edge.yaw)]; })];
  let distance = Infinity;
  for (const solid of solids) for (const [a, b] of polygonEdges(solid)) {
    const dx = b[0] - a[0], dz = b[1] - a[1], cross = nx * dz - nz * dx;
    if (Math.abs(cross) < 1e-8) continue;
    const px = a[0] - x, pz = a[1] - z;
    const t = (px * dz - pz * dx) / cross, u = (px * nz - pz * nx) / cross;
    if (t > .2 && t < distance && u >= 0 && u <= 1) distance = t;
  }
  return { distance, x: x + nx * distance, z: z + nz * distance };
}

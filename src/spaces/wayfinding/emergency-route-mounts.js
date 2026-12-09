import { CollisionMap } from '../../scene/spatial/collision-map.js';
import { polygonEdges, rectangle, span } from '../../scene/spatial/polygons.js';
import { windowProfile } from '../../building/openings/window-assemblies.js';
import { windowFrameMiters } from '../../building/openings/frame-miters.js';
import { openingFootprint } from '../../building/openings/opening-returns.js';
import { medicalDoorDimensions } from '../../building/openings/medical-door-fitouts.js';
import { blocksOpening, openingClearances } from '../../scene/spatial/opening-clearance.js';
import { EMERGENCY_SIGN_SIZE } from '../../models/signage/emergency-sign-dimensions.js';

// Low route signs use their own wall band: room boards and door headers above
// them do not occupy it. Window sills are real mounting surfaces at this height.
export function emergencyRouteMounts(floor, decks, obstacles) {
  const y = .35;
  const { width, height } = EMERGENCY_SIGN_SIZE;
  const clearance = new CollisionMap([...floor.slab, ...decks]);
  const sight = new CollisionMap([...floor.slab, ...decks]);
  const reserved = new CollisionMap([...floor.slab, ...decks]);
  for (const polygon of obstacles) reserved.add(polygon);
  const faces = [];
  const openings = openingClearances(floor);
  const add = (polygon, surface, support = true) => {
    clearance.add(polygon);
    if (support) for (const [start, end] of polygonEdges(polygon)) {
      const edge = span(start, end);
      if (edge.length >= width + .06) faces.push({ start, ...edge, surface });
    }
    if (surface) sight.add(polygon);
  };
  for (const polygon of [...floor.walls, ...(floor.partitions || [])]) add(polygon, 'wall');
  for (const polygon of floor.glassPartitions || []) add(polygon, 'partition-sill', floor.id === 3);
  const miters = windowFrameMiters(floor);
  for (const window of floor.windows) {
    const { body, depth, low } = windowProfile(floor, window);
    const miter = miters.get(window);
    const footprint = miter ? openingFootprint(body, depth, floor.facade, [], miter.lining)
      : [rectangle(body.x, body.z, body.length, depth, body.yaw)];
    add(footprint, 'window-sill',
      !['cashier', 'pharmacy', 'sampling'].includes(window.type) && low > y + height / 2 + .04);
  }
  for (const opening of [...floor.doors, ...(floor.passages || [])]) {
    const edge = span(opening.a, opening.b);
    add([rectangle(edge.x, edge.z, edge.length + .08, Math.max(.055, opening.depth || .18), edge.yaw)], '', false);
    if (!opening.medicalSlide) continue;
    const { direction, face } = opening.medicalSlide;
    const { travel, leafWidth, standoff } = medicalDoorDimensions(edge.length, 0, opening.medicalSlide);
    const along = direction * travel, normal = face * (opening.depth / 2 + standoff + .055);
    add([rectangle(edge.x + edge.dx * along - edge.dz * normal,
      edge.z + edge.dz * along + edge.dx * normal, leafWidth + .10, .22, edge.yaw)], '', false);
  }
  // Check the whole perimeter before adding the columns themselves. Allow
  // for small CAD gaps at wall, window and doorway junctions.
  const isolatedColumns = new Set(floor.columns.filter(polygon => polygonEdges(polygon).every(([a, b]) => {
    const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .04));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      if (!clearance.clear(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, .03)) return false;
    }
    return true;
  })));
  for (const polygon of floor.columns) add(polygon, isolatedColumns.has(polygon) ? 'isolated-column' : 'wall');

  const visible = (x, z, px, pz) => {
    const steps = Math.max(1, Math.ceil(Math.hypot(px - x, pz - z) / .06));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (!sight.clear(x + (px - x) * t, z + (pz - z) * t, .012)) return false;
    }
    return true;
  };

  return (x, z, direction) => {
    for (const maxDistance of [1.65, 2.2, 2.8, 4, 6, 8]) {
      let best;
      for (const edge of faces) {
        if (Math.abs(edge.dx * direction[0] + edge.dz * direction[1]) < .985
          || edge.length < width + .06) continue;
        const [sx, sz] = edge.start;
        const projected = (x - sx) * edge.dx + (z - sz) * edge.dz;
        const positions = edge.surface === 'isolated-column' ? [edge.length / 2]
          : [0, -.4, .4, -.8, .8, -1.2, 1.2].map(shift =>
            Math.max(width / 2 + .03, Math.min(edge.length - width / 2 - .03, projected + shift)));
        for (const t of positions) {
          const px = sx + t * edge.dx - edge.dz * .038;
          const pz = sz + t * edge.dz + edge.dx * .038;
          const distance = Math.hypot(px - x, pz - z);
          if (distance > maxDistance || best && distance >= best.distance
            || -edge.dz * (x - px) + edge.dx * (z - pz) < .03) continue;
          let fits = true;
          for (let i = 0; i <= 10; i++) {
            const across = (i / 10 - .5) * width;
            const a = px + edge.dx * across, b = pz + edge.dz * across;
            if (!clearance.clear(a, b, .025) || !reserved.clear(a, b, .04)) { fits = false; break; }
          }
          if (!fits || blocksOpening(rectangle(px, pz, width + .02, .04, edge.yaw), openings)
            || !visible(x, z, px, pz)) continue;
          best = { x: px, y, z: pz, yaw: edge.yaw, width, height, distance, surface: edge.surface };
        }
      }
      if (best) {
        reserved.add([rectangle(best.x, best.z, width + .12, .06, best.yaw)]);
        return best;
      }
    }
    return null;
  };
}

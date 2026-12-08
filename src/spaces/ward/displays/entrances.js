import { inPolygon, polygonEdges, rectangle, span } from '../../../scene/spatial/polygons.js';
import { blocksOpening, footprintsOverlap, openingClearances } from '../../../scene/spatial/opening-clearance.js';
import { fireCabinetMounts } from '../../../building/finishes/wall-fixture-mounts.js';
import { WARD_ROOMS } from '../layout.js';
import { roomDisplay } from '../../../models/displays/ward-entrance-display.js';

export function wardEntranceDisplaySpecs(floor) {
  if (floor.id !== 3) return [];
  return WARD_ROOMS.map(room => ({ id: room.code, room: room.code, title: room.title, door: room.door,
    anchor: [room.beds[0].x, room.beds[0].z], beds: room.beds.map(bed => ({ ...bed, care: 'Ⅱ级护理' })) }));
}

// Resolve all displays together before streaming individual entrances. This
// keeps adjacent room screens from choosing the same narrow wall pier.
export function wardEntranceDisplayMounts(floor) {
  const solids = [...floor.walls, ...floor.columns];
  const faces = solids.flatMap(poly => [...polygonEdges(poly)].map(([a, b]) => ({ start: a, ...span(a, b) })))
    .filter(edge => edge.length > .34);
  const clearances = openingClearances(floor), reserved = [];
  const cabinets = fireCabinetMounts(floor.id).map(c => rectangle(c.x, c.z, c.width + .18, .40, c.yaw));
  return wardEntranceDisplaySpecs(floor).map(spec => {
    const width = spec.width ?? .46;
    const door = floor.doors.find(d => Math.hypot((d.a[0] + d.b[0]) / 2 - spec.door[0], (d.a[1] + d.b[1]) / 2 - spec.door[1]) < .015);
    if (!door) throw new Error('房门信息屏缺少入口：' + spec.id);
    const entry = span(door.a, door.b);
    const outward = (spec.anchor[0] - entry.x) * -entry.dz + (spec.anchor[1] - entry.z) * entry.dx > 0 ? -1 : 1;
    const nx = -entry.dz * outward, nz = entry.dx * outward, yaw = Math.atan2(nx, nz);
    let best;
    for (const edge of faces) {
      if (edge.length < width + .08) continue;
      if (Math.abs(edge.dx * entry.dx + edge.dz * entry.dz) < .985) continue;
      const normal = (edge.x - entry.x) * nx + (edge.z - entry.z) * nz;
      if (normal < .025 || normal > .40 || Math.hypot(edge.x - entry.x, edge.z - entry.z) > edge.length / 2 + 2) continue;
      for (const side of [1, -1]) for (const gap of [.10, .24, .40, .60, .80]) {
        const along = side * (entry.length / 2 + width / 2 + gap);
        const tx = entry.x + entry.dx * along, tz = entry.z + entry.dz * along;
        const t = Math.max(width / 2 + .04, Math.min(edge.length - width / 2 - .04,
          (tx - edge.start[0]) * edge.dx + (tz - edge.start[1]) * edge.dz));
        const wallX = edge.start[0] + edge.dx * t, wallZ = edge.start[1] + edge.dz * t;
        const offset = (wallX - entry.x) * entry.dx + (wallZ - entry.z) * entry.dz;
        if (Math.abs(offset) < entry.length / 2 + width / 2 + .07 || Math.abs(offset) > entry.length / 2 + 1.6) continue;
        let backed = true;
        for (const f of [-.49, -.25, 0, .25, .49]) {
          const x = wallX + Math.cos(yaw) * width * f, z = wallZ - Math.sin(yaw) * width * f;
          if (!solids.some(poly => inPolygon(poly, x - nx * .015, z - nz * .015))
            || solids.some(poly => inPolygon(poly, x + nx * .08, z + nz * .08))) { backed = false; break; }
        }
        if (!backed) continue;
        const x = wallX + nx * .042, z = wallZ + nz * .042;
        const polygon = rectangle(x + nx * .035, z + nz * .035, width + .04, .07, yaw);
        if (blocksOpening(polygon, clearances) || [...reserved, ...cabinets].some(p => footprintsOverlap(p, polygon))) continue;
        const score = Math.abs(offset) + normal * 2 + (side < 0 ? .01 : 0);
        if (!best || score < best.score) best = { x, z, yaw, wall: [wallX, wallZ], polygon, score };
      }
    }
    if (!best) throw new Error('房门信息屏无可用实墙：' + spec.id);
    reserved.push(best.polygon);
    return { ...spec, mount: best };
  });
}

export function furnishWardEntranceDisplays(rig, floor) {
  if (floor.id !== 3) return;
  for (const spec of wardEntranceDisplayMounts(floor)) {
    const { x, z, yaw } = spec.mount;
    rig.defer('病房门口信息屏', [x - .40, z - .40, x + .40, z + .40], r => {
      const display = roomDisplay(spec);
      r.place(display, x, z, yaw); display.position.y = 1.60;
    });
  }
}

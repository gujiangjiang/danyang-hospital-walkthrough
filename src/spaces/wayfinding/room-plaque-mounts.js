import { ROOM_WALL_PLAQUE, roomWallPlaque } from '../../models/signage/room-wall-plaque.js';
import { CollisionMap } from '../../scene/spatial/collision-map.js';
import { distanceToSegmentSq, inPolygon, span } from '../../scene/spatial/polygons.js';
import { windowProfile } from '../../building/openings/window-assemblies.js';
import { medicalDoorDimensions } from '../../building/openings/medical-door-fitouts.js';
import { fireCabinetMounts } from '../../building/finishes/wall-fixture-mounts.js';
import { floorIndexLayouts } from './floor-index-layouts.js';
import { wardEntranceDisplayMounts } from '../ward/displays/entrances.js';
import { NURSE_STATIONS } from '../nursing-stations/layouts.js';
import { roomPlaqueException } from './room-plaque-layouts.js';

// Public-facing consultation and diagnostic departments share triangular blades.
export const isOutpatientDepartment = room => room?.name === '清创室'
  || ['clinic', 'dental', 'ecg', 'ultrasound', 'ct', 'dr', 'lab'].includes(room?.kind);

export function roomPlaqueMounts(group, floor) {
  const audit = group.userData.roomPlaqueAudit = [];
  const solid = [...floor.walls, ...floor.columns];
  const clear = new CollisionMap(floor.slab);
  for (const polygon of solid) clear.add(polygon);
  const faces = solid.flatMap(polygon => polygon.flatMap(ring => ring.map((a, i) => ({ a, ...span(a, ring[(i + 1) % ring.length]) }))));
  const occupied = [];
  for (const fixture of fireCabinetMounts(floor.id)) occupied.push({ x: fixture.x, z: fixture.z, width: fixture.width + .12 });
  for (const index of floorIndexLayouts(floor)) {
    occupied.push({ x: index.at[0], z: index.at[1], width: (index.width ?? .68) + .12 });
    if (index.map) occupied.push({ x: index.map.at[0], z: index.map.at[1], width: 1.02 });
  }
  for (const display of wardEntranceDisplayMounts(floor)) {
    occupied.push({ x: display.mount.x, z: display.mount.z, width: (display.width ?? .46) + .12 });
  }
  const stationIds = floor.id === 1 ? ['resuscitation'] : floor.id === 2 ? ['infusion'] : ['ward', 'eicu'];
  for (const id of stationIds) {
    const { wall: [x, z, width] } = NURSE_STATIONS[id];
    occupied.push({ x, z, width: width + .18 });
  }
  const overlaps = (x, z, width, yaw) => occupied.some(p =>
    // Plaques on the two opposite faces of one wall or fixed pane do not
    // compete for the same mounting surface.
    !(p.yaw !== undefined && Math.cos(p.yaw - yaw) < -.995)
    && Math.hypot(x - p.x, z - p.z) < (width + p.width) / 2 + .04);

  function mount(edge, outward, title, { icons = [], sliding, headerOnly, glassDoor, roomPolygon } = {}) {
    const reviewed = roomPlaqueException(floor, edge);
    const wallMount = reviewed?.wallMounts?.find(mount => mount.outward === outward);
    const record = { title, at: [edge.x, edge.z], outward, status: 'exception' };
    audit.push(record);
    if (reviewed?.guide) { Object.assign(record, { reason: reviewed.reason, existingGuide: reviewed.guide }); return null; }
    if (headerOnly && !wallMount) { record.reason = '病房门侧已有护理信息屏，房间名称统一使用门上窄横牌'; return null; }
    if (reviewed?.header) { record.reason = reviewed.reason; return null; }
    const nx = -edge.dz * outward, nz = edge.dx * outward;
    const yaw = edge.yaw + (outward < 0 ? Math.PI : 0);
    const approachCell = floor.rooms.find(poly => inPolygon(poly,
      edge.x + nx * ((edge.depth || .18) / 2 + .30),
      edge.z + nz * ((edge.depth || .18) / 2 + .30)));
    const y = ROOM_WALL_PLAQUE.center;
    const scale = wallMount?.scale ?? 1;
    const candidates = wallMount ? [{ ...wallMount, y, width: ROOM_WALL_PLAQUE.width * scale, scale, score: 0 }] : [];
    // Fixed glazing belongs to the entrance itself. Use its pane, never the
    // moving leaf or the neighbouring room's perpendicular return wall.
    if (glassDoor && !wallMount) {
      for (const window of floor.windows.filter(window => window.type === 'glass' && !window.outside)) {
        const profile = windowProfile(floor, window), pane = profile.edge;
        if (Math.abs(pane.dx * edge.dx + pane.dz * edge.dz) < .995
          || Math.abs((pane.x - edge.x) * nx + (pane.z - edge.z) * nz) > .08) continue;
        const divisions = Math.max(1, Math.ceil(pane.length / 1.30)), bay = pane.length / divisions;
        for (const scale of [1, .8]) {
          const width = ROOM_WALL_PLAQUE.width * scale;
          if (bay < width + .09 || y - .24 * scale < profile.low + .06 || y + .24 * scale > profile.high - .06) continue;
          for (let i = 0; i < divisions; i++) {
            const offset = (i + .5) * bay - pane.length / 2;
            const x = pane.x + pane.dx * offset, z = pane.z + pane.dz * offset;
            const along = Math.abs((x - edge.x) * edge.dx + (z - edge.z) * edge.dz);
            if (along < edge.length / 2 + width / 2 + .04 || along > edge.length / 2 + .78) continue;
            if (overlaps(x, z, width, yaw)) continue;
            if (![.55, .80].some(distance => clear.clear(x + nx * distance, z + nz * distance, .18))) continue;
            candidates.push({ x, z, y, yaw, width, scale, mount: 'fixed-glass', glass: { a: window.a, b: window.b }, score: along + (1 - scale) * 3 });
          }
        }
      }
    }
    const parking = sliding ? medicalDoorDimensions(edge.length, 0, sliding) : null;
    if (!wallMount && !candidates.length) for (const scale of [1, .8]) {
      const width = ROOM_WALL_PLAQUE.width * scale;
      for (const face of faces) {
        if (face.length < width + .06 || Math.abs(face.dx * edge.dx + face.dz * edge.dz) < .995) continue;
        const projected = (edge.x - face.a[0]) * face.dx + (edge.z - face.a[1]) * face.dz;
        // Prefer an 80 mm gap to the opening; a short but complete pier may
        // use 30 mm, still clear of the frame's outer half-width.
        const endGap = edge.length / 2 + width / 2 + .03;
        for (const side of [-1, 1]) for (const extra of [0, .12, .26, .42, .62, .84]) {
          const desiredX = edge.x + edge.dx * side * (endGap + .05 + extra);
          const desiredZ = edge.z + edge.dz * side * (endGap + .05 + extra);
          const alongFace = Math.max(width / 2 + .03, Math.min(face.length - width / 2 - .03,
            projected + (desiredX - edge.x) * face.dx + (desiredZ - edge.z) * face.dz));
          const x = face.a[0] + face.dx * alongFace, z = face.a[1] + face.dz * alongFace;
          const along = (x - edge.x) * edge.dx + (z - edge.z) * edge.dz;
          const normal = (x - edge.x) * nx + (z - edge.z) * nz;
            if (Math.abs(along) < endGap || Math.abs(along) > edge.length / 2 + .78
              || Math.abs(normal - (edge.depth || .18) / 2) > .28) continue;
            if (roomPolygon && ![-width * .4, 0, width * .4].some(shift => [.3, .6, 1.0].some(reach =>
              inPolygon(roomPolygon, x + edge.dx * shift - nx * (normal + reach), z + edge.dz * shift - nz * (normal + reach))))) continue;
            const own = Math.sqrt(distanceToSegmentSq(x, z, [edge.x - edge.dx * edge.length / 2, edge.z - edge.dz * edge.length / 2],
              [edge.x + edge.dx * edge.length / 2, edge.z + edge.dz * edge.length / 2]));
            if (floor.doors.some(door => {
              const other = span(door.a, door.b);
              return Math.hypot(other.x - edge.x, other.z - edge.z) > .02
                && Math.abs(other.dx * edge.dx + other.dz * edge.dz) > .995
                && Math.abs((other.x - edge.x) * nx + (other.z - edge.z) * nz) < .30
                && Math.sqrt(distanceToSegmentSq(x, z, door.a, door.b)) + .015 < own;
            })) continue;
          if (parking && along * sliding.direction > 0
            && along * sliding.direction - width / 2 < edge.length / 2 + parking.travel + parking.overlap + .06) continue;
          if (overlaps(x, z, width, yaw)) continue;
          // Both the complete back and a clear, usable approach must belong to
          // this wall face. This rejects glazing, door reveals and inside faces.
          if (![-.5, 0, .5].every(t => {
            const px = x + edge.dx * width * t, pz = z + edge.dz * width * t;
            return solid.some(p => inPolygon(p, px - nx * .008, pz - nz * .008))
              && clear.clear(px + nx * .06, pz + nz * .06, .018);
          })) continue;
          if (![.55, .80].some(distance => clear.clear(x + nx * distance, z + nz * distance, .18))) continue;
          const score = Math.abs(along) - edge.length / 2 + Math.abs(normal - (edge.depth || .18) / 2) * 3 + (1 - scale) * 3;
          candidates.push({ x, z, yaw, y, scale, width, score });
        }
      }
    }
    // A usable face in the next room is still the wrong entrance. Require
    // the whole plaque's front to share the actual doorway's approach cell.
    const p = candidates.filter(p => !approachCell || [-.4, 0, .4].every(t =>
      inPolygon(approachCell, p.x + Math.cos(p.yaw) * p.width * t + Math.sin(p.yaw) * .20,
        p.z - Math.sin(p.yaw) * p.width * t + Math.cos(p.yaw) * .20)))
      .sort((a, b) => a.score - b.score)[0];
    if (!p) {
      record.reason = reviewed?.reason || '门旁实墙、相邻设施或横拉门停靠区无法容纳最小 24 × 38.4 厘米牌体';
      return null;
    }
    record.status = 'wall';
    if (wallMount) record.reason = reviewed.reason;
    const plate = roomWallPlaque(title, { icons, scale: p.scale });
    plate.position.set(p.x, p.y, p.z); plate.rotation.y = p.yaw;
    Object.assign(plate.userData.roomWallPlaque, { at: record.at, outward, mount: p.mount || 'wall', glass: p.glass });
    Object.assign(record, { position: [p.x, p.y, p.z], scale: p.scale, mount: p.mount || 'wall' });
    occupied.push(p); group.add(plate); return plate;
  }

  return { mount, reserve(x, z, width) { occupied.push({ x, z, width }); } };
}

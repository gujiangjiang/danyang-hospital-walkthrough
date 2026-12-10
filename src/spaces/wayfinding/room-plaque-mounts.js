import { ROOM_WALL_PLAQUE, roomWallPlaque } from '../../models/signage/room-wall-plaque.js';
import { CollisionMap } from '../../scene/spatial/collision-map.js';
import { inPolygon, span } from '../../scene/spatial/polygons.js';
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

  function mount(edge, outward, title, { icons = [], sliding, headerOnly } = {}) {
    const reviewed = roomPlaqueException(floor, edge);
    const record = { title, at: [edge.x, edge.z], outward, status: 'exception' };
    audit.push(record);
    if (reviewed?.guide) { Object.assign(record, { reason: reviewed.reason, existingGuide: reviewed.guide }); return null; }
    if (headerOnly) { record.reason = '病房门侧已有护理信息屏，房间名称统一使用门上窄横牌'; return null; }
    if (reviewed?.header) { record.reason = reviewed.reason; return null; }
    const nx = -edge.dz * outward, nz = edge.dx * outward;
    const yaw = edge.yaw + (outward < 0 ? Math.PI : 0);
    const y = ROOM_WALL_PLAQUE.center;
    const candidates = [];
    const parking = sliding ? medicalDoorDimensions(edge.length, 0, sliding) : null;
    for (const scale of [1, .8]) {
      const width = ROOM_WALL_PLAQUE.width * scale;
      for (const face of faces) {
        if (face.length < width + .06 || Math.abs(face.dx * edge.dx + face.dz * edge.dz) < .995) continue;
        const projected = (edge.x - face.a[0]) * face.dx + (edge.z - face.a[1]) * face.dz;
        const endGap = edge.length / 2 + width / 2 + .08;
        for (const side of [-1, 1]) for (const extra of [0, .12, .26, .42, .62, .84]) {
          const desiredX = edge.x + edge.dx * side * (endGap + extra);
          const desiredZ = edge.z + edge.dz * side * (endGap + extra);
          const alongFace = Math.max(width / 2 + .03, Math.min(face.length - width / 2 - .03,
            projected + (desiredX - edge.x) * face.dx + (desiredZ - edge.z) * face.dz));
          const x = face.a[0] + face.dx * alongFace, z = face.a[1] + face.dz * alongFace;
          const along = (x - edge.x) * edge.dx + (z - edge.z) * edge.dz;
          const normal = (x - edge.x) * nx + (z - edge.z) * nz;
          if (Math.abs(along) < endGap || Math.abs(along) > edge.length / 2 + 1.20
            || Math.abs(normal - (edge.depth || .18) / 2) > .28) continue;
          if (parking && along * sliding.direction > 0
            && along * sliding.direction - width / 2 < edge.length / 2 + parking.travel + parking.overlap + .06) continue;
          if (occupied.some(item => Math.hypot(x - item.x, z - item.z) < (width + item.width) / 2 + .04)) continue;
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
    // A door that ends at a corner may use the adjacent return, provided the
    // plaque remains on the same entrance side and can be read before entering.
    if (!candidates.length) for (const scale of [1, .8]) {
      const width = ROOM_WALL_PLAQUE.width * scale;
      for (const face of faces) {
        if (face.length < width + .06 || Math.abs(face.dx * edge.dx + face.dz * edge.dz) > .20) continue;
        for (const direction of [-1, 1]) {
          const fx = -face.dz * direction, fz = face.dx * direction;
          const projected = (edge.x - face.a[0]) * face.dx + (edge.z - face.a[1]) * face.dz;
          for (const shift of [0, -.20, .20, -.40, .40]) {
            const t = Math.max(width / 2 + .03, Math.min(face.length - width / 2 - .03, projected + shift));
            const x = face.a[0] + face.dx * t, z = face.a[1] + face.dz * t;
            const along = (x - edge.x) * edge.dx + (z - edge.z) * edge.dz;
            const normal = (x - edge.x) * nx + (z - edge.z) * nz;
            if (normal < .08 || normal > .70 || Math.abs(along) < edge.length / 2 - .06
              || Math.abs(along) > edge.length / 2 + .65) continue;
            if (occupied.some(item => Math.hypot(x - item.x, z - item.z) < (width + item.width) / 2 + .04)) continue;
            if (![-.5, 0, .5].every(part => {
              const px = x + face.dx * width * part, pz = z + face.dz * width * part;
              return solid.some(p => inPolygon(p, px - fx * .008, pz - fz * .008))
                && clear.clear(px + fx * .06, pz + fz * .06, .018);
            })) continue;
            if (![.50, .75].some(distance => {
              const px = x + fx * distance, pz = z + fz * distance;
              return (px - edge.x) * nx + (pz - edge.z) * nz > .10 && clear.clear(px, pz, .18);
            })) continue;
            candidates.push({ x, z, y, width, scale, yaw: Math.atan2(fx, fz), score: Math.hypot(x - edge.x, z - edge.z) + (1 - scale) * 3 });
          }
        }
      }
    }
    const p = candidates.sort((a, b) => a.score - b.score)[0];
    if (!p) {
      record.reason = reviewed?.reason || '门旁实墙、相邻设施或横拉门停靠区无法容纳最小 24 × 38.4 厘米牌体';
      return null;
    }
    record.status = 'wall';
    const plate = roomWallPlaque(title, { icons, scale: p.scale });
    plate.position.set(p.x, p.y, p.z); plate.rotation.y = p.yaw;
    Object.assign(plate.userData.roomWallPlaque, { at: record.at, outward });
    Object.assign(record, { position: [p.x, p.y, p.z], scale: p.scale });
    occupied.push(p); group.add(plate); return plate;
  }

  return { mount, reserve(x, z, width) { occupied.push({ x, z, width }); } };
}

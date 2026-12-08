import { inPolygon } from './scene/spatial/polygons.js';
import { clinicalCollision } from './scene/spatial/mesh-collision.js';
import { finishEquipment } from './render/geometry/finish-model.js';
import { supportFactories, supportSizes } from './support-room-props.js';
import layouts from './service-room-layouts.json';

export const serviceRoomLayout = (floor, poly) => poly && layouts.find(layout =>
  layout.floor === floor.id && inPolygon(poly, ...layout.anchor));

export function furnishServiceRooms(rig, floor) {
  const audits = [];
  for (const layout of layouts.filter(layout => layout.floor === floor.id)) {
    const room = floor.districts.find(room => room.poly && inPolygon(room.poly, ...layout.anchor));
    const audit = { id: layout.id, name: layout.name, anchor: layout.anchor, units: [], missing: [] };
    if (!room) { audit.missing.push('原图房间'); audits.push(audit); continue; }
    for (const [index, unit] of layout.units.entries()) {
      rig.defer(layout.name + ' · ' + unit.name, [unit.at[0] - 2, unit.at[1] - 2, unit.at[0] + 2, unit.at[1] + 2], rig => {
      const factory = supportFactories[unit.type];
      if (!factory) throw new Error('未知配套用房家具：' + unit.type);
      const item = factory({ ceiling: floor.ceiling, ...unit.options });
      item.name = `${layout.name} · ${unit.name}`;
      item.userData.serviceRoom = { id: layout.id, type: unit.type, index };
      const size = supportSizes[unit.type], yaw = unit.yaw * Math.PI / 180;
      // These rods and empty hangers are wholly above head height. Do not
      // turn their ceiling projection into a solid obstacle on the floor.
      const footprint = unit.type === 'ceilingRails' ? null : size;
      if (rig.place(item, ...unit.at, yaw, footprint)) {
        clinicalCollision(rig.collision, item);
        finishEquipment(item);
        audit.units.push({ type: unit.type, at: unit.at, yaw, size });
      } else audit.missing.push(unit.name);
      });
    }
    audits.push(audit);
  }
  rig.group.userData.serviceRooms = audits;
}

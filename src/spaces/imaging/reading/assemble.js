import layouts from './layouts.json';
import { desk as deskModel } from '../../../models/furniture/desks/office-desk.js';
import { computer } from '../../../models/equipment/office/computer.js';
import { officeChair } from '../../../models/furniture/seating/office-chair.js';
import { staffWardrobe } from '../../../models/furniture/storage/staff-wardrobe.js';
import { dutyBed } from '../../../models/furniture/beds/staff-duty-bed.js';
import { clinicalCollision } from '../../../scene/spatial/mesh-collision.js';
import { finishEquipment } from '../../../render/geometry/finish-model.js';
import { inPolygon } from '../../../scene/spatial/polygons.js';
import { placePhone, placePrinter } from '../../../scene/placement/office-devices.js';

export const imagingReadingLayout = (floor, poly) => poly && layouts.find(p =>
  p.floor === floor.id && inPolygon(poly, ...p.anchor));

export function furnishImagingReading(rig, floor) {
  for (const layout of layouts.filter(p => p.floor === floor.id)) {
    rig.defer(layout.name, [layout.anchor[0] - 5, layout.anchor[1] - 4,
      layout.anchor[0] + 5, layout.anchor[1] + 4], rig => {
    const place = (item, role, index, x, z, degrees, size) => {
      item.name = `${layout.name} · ${role} ${index + 1}`;
      item.userData.imagingReading = { id: layout.id, role, index };
      if (!rig.place(finishEquipment(item), x, z, degrees * Math.PI / 180, size))
        throw new Error('影像阅片值班陈设与原图净空冲突：' + item.name);
      clinicalCollision(rig.collision, item);
    };
    for (const [i, [x, z, yaw]] of layout.desks.entries()) {
      const [w, d] = layout.deskSize, desk = deskModel({ w, d, drawers: false });
      const pc = computer({ scale: .84 });
      pc.position.set(0, .7525, -.10); desk.add(pc);
      if (i === layout.desks.length - 1)
        placePrinter(desk, layout.id, -.50, .7525, 0, Math.PI / 2, .90, 'opposite-end');
      if (i === layout.desks.length - 1)
        placePhone(desk, layout.id, .50, .7525, .04);
      place(desk, '阅片工位', i, x, z, yaw, [w, d]);
      const angle = yaw * Math.PI / 180;
      place(officeChair(), '工位椅', i, x + Math.sin(angle) * layout.chairOffset,
        z + Math.cos(angle) * layout.chairOffset, yaw + 180, [.65, .65]);
    }
    // Both rooms show ordinary beds with their heads towards the northwest.
    for (const [i, [x, z, yaw]] of layout.beds.entries())
      place(dutyBed(.884, 1.99), '值班床', i, x, z, yaw, [.884, 1.99]);
    const [x, z, yaw, w, d, h] = layout.cabinet;
    place(staffWardrobe(w, h, d), '衣物柜', 0, x, z, yaw, [w, d]);
    });
  }
}

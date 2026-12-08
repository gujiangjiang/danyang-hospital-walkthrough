import layouts from './layouts.json';
import { desk as deskModel } from '../../../models/furniture/desks/office-desk.js';
import { computer } from '../../../models/equipment/office/computer.js';
import { officeChair } from '../../../models/furniture/seating/office-chair.js';
import { cabinet } from '../../../models/furniture/storage/cabinet.js';
import { sideChair } from '../../../models/furniture/seating/side-chair.js';
import { multifunctionPrinter } from '../../../models/equipment/office/multifunction-printer.js';
import { finishEquipment } from '../../../render/geometry/finish-model.js';
import { placePhone } from '../../../scene/placement/office-devices.js';

export function furnishOffices(rig, floor) {
  for (const layout of layouts.filter(r => r.floor === floor.id)) {
    const positions = [...layout.desks, ...layout.cabinets];
    rig.defer(layout.name, [Math.min(...positions.map(p => p[0])) - 2, Math.min(...positions.map(p => p[1])) - 2,
      Math.max(...positions.map(p => p[0])) + 2, Math.max(...positions.map(p => p[1])) + 2], rig => {
    const tag = (item, role, index) => {
      item.name = `${layout.name} · ${role} ${index + 1}`;
      item.userData.reviewedOffice = { id: layout.id, role, index };
      return finishEquipment(item);
    };
    for (const [index, [x, z, degrees]] of layout.desks.entries()) {
      const yaw = degrees * Math.PI / 180;
      const [w, d] = layout.deskSize || [1.18, .58];
      const desk = deskModel({ w, d });
      const pc = computer({ scale: .78 });
      pc.position.set(0, .752, -.12); desk.add(pc);
      if (index === 0) placePhone(desk, `office-${layout.id}-1`, .46, .7525, .02);
      rig.place(tag(desk, '办公桌', index), x, z, yaw, [w, d]);
       const offset = layout.chairOffsets?.[index] ?? layout.chairOffset ?? .61;
       const chair = officeChair(), scale = layout.chairScale || 1;
       chair.scale.set(scale, 1, scale);
       // A tucked seat may extend beneath the desk's open leg space. Door
       // clearances still apply to its complete model and collision footprint.
       rig.place(tag(chair, '办公椅', index), x + Math.sin(yaw) * offset,
         z + Math.cos(yaw) * offset, yaw + Math.PI, [.65 * scale, .65 * scale], offset >= .5);
    }
    for (const [index, [x, z, degrees, w, d, h]] of layout.cabinets.entries())
      rig.place(tag(cabinet({ w, d, h, doors: Math.ceil(w / .65) }), '储物柜', index),
        x, z, degrees * Math.PI / 180, [w, d]);
    for (const [index, [x, z, degrees]] of (layout.visitorChairs || []).entries())
      rig.place(tag(sideChair(), '访客椅', index), x, z, degrees * Math.PI / 180, [.46, .46]);
    if (layout.printer) {
      const [x, z, degrees, height] = layout.printer;
      const printer = tag(multifunctionPrinter({ id: `office-${layout.id}`, placement: 'cabinet' }), '打印复印一体机', 0);
      printer.position.set(x, height, z); printer.rotation.y = degrees * Math.PI / 180;
      rig.group.add(printer);
    }
    });
  }
}

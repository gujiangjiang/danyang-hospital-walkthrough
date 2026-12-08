import { desk as deskModel } from '../../models/furniture/desks/office-desk.js';
import { roundStool } from '../../models/furniture/seating/round-stool.js';
import { finishEquipment } from '../../render/geometry/finish-model.js';
import { TURN } from '../../scene/spatial/headings.js';

export function furnishConsultation(rig, floor) {
  // The first-floor room is only 1.54 m wide. Use the same table and stools as
  // the surgical suite, turned lengthwise with a clear aisle on the east side.
  const [x, z, yaw, width, depth, seatAlong, seatAcross] = floor.id === 1
    ? [10.55, 30.925, TURN, .92, .74, .70, .23]
    : [.695, 33.95, 0, 1.0, 1.10, .78, .315];
  const table = finishEquipment(deskModel({ w: width, d: depth, drawers: false }));
  table.name = '谈话间 · 洽谈桌';
  if (!rig.place(table, x, z, yaw, [width, depth])) throw new Error('谈话间洽谈桌无法归位');
  for (const along of [-seatAlong, seatAlong]) for (const across of [-seatAcross, seatAcross]) {
    const stool = finishEquipment(roundStool());
    stool.name = '谈话间 · 圆凳';
    const seatX = x + Math.cos(yaw) * along + Math.sin(yaw) * across;
    const seatZ = z - Math.sin(yaw) * along + Math.cos(yaw) * across;
    if (!rig.place(stool, seatX, seatZ, 0, [.35, .35])) throw new Error('谈话间圆凳无法归位');
  }
}

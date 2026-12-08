import { clinicalCollision } from '../../../scene/spatial/mesh-collision.js';
import { finishEquipment } from '../../../render/geometry/finish-model.js';
import { contrastInjector } from '../../../models/equipment/medical/imaging/contrast-injector.js';
import { gantry } from '../../../models/equipment/medical/imaging/ct/gantry.js';
import { table } from '../../../models/equipment/medical/imaging/ct/patient-table.js';

export const TURN = Math.PI / 2;

export function furnishCt(rig, floor) {
  // 建筑14 · 00家具 4459–4478: the scan is along the original oblique CT
  // centreline. The injector is north of the table, away from the entry and FHC1512.
  const x = 23.43, z = 2.850, yaw = Math.atan2(1, .185);
  for (const device of [gantry(floor.ceiling), table(), contrastInjector(floor.ceiling)]) {
    rig.place(finishEquipment(device), x, z, yaw);
    clinicalCollision(rig.collision, device);
    if (!rig.reserve(device.userData.clinicalFootprint, device.name)) throw new Error('CT 设备侵入原门洞：' + device.name);
  }
}

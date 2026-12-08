import { inPolygon } from '../../scene/spatial/polygons.js';
import { fireCabinet } from '../../models/fixtures/fire-cabinet.js';
import { fireCabinetMounts } from './wall-fixture-mounts.js';
import { onObject } from '../../scene/placement/mount-object.js';

export function furnishFireCabinets(rig, floor) {
  // 建筑14「扩大前室」与谈话间外走廊交界没有设备符号，保持过道净空。
  // Mount cabinets into clear wall runs, facing the corridor, instead of
  // placing freestanding boxes in the walking path.
  for (const mount of fireCabinetMounts(floor.id)) {
    const { id, x, z, yaw, evidence } = mount;
    if (!rig.collision.slab.some(p => inPolygon(p, x, z))) continue;
    rig.defer('消火栓', [x - 1, z - 1, x + 1, z + 1], rig => {
      const cabinet = fireCabinet();
      cabinet.userData.fireSafety = { id, evidence };
      return onObject(rig.group, cabinet, x, 0, z, yaw);
    });
  }
}

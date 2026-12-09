import { rectangle } from '../../scene/spatial/polygons.js';
import { fireCabinet } from '../../models/fixtures/fire-cabinet.js';
import { fireCabinetMounts } from './wall-fixture-mounts.js';
import { onObject } from '../../scene/placement/mount-object.js';

export function furnishFireCabinets(rig, floor) {
  for (const { id, x, z, yaw, width, depth, evidence } of fireCabinetMounts(floor.id)) {
    rig.collision.add([rectangle(x + Math.sin(yaw) * depth / 2,
      z + Math.cos(yaw) * depth / 2, width, depth, yaw)]);
    rig.defer('消火栓', [x - 1, z - 1, x + 1, z + 1], rig => {
      const cabinet = fireCabinet(width);
      cabinet.userData.fireSafety = { id, evidence };
      return onObject(rig.group, cabinet, x, 0, z, yaw);
    });
  }
}

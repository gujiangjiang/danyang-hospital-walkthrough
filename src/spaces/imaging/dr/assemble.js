import { clinicalCollision } from '../../../scene/spatial/mesh-collision.js';
import { finishEquipment } from '../../../render/geometry/finish-model.js';
import { ceilingTube } from '../../../models/equipment/medical/imaging/dr/ceiling-tube.js';
import { imagingTable } from '../../../models/equipment/medical/imaging/dr/imaging-table.js';
import { uprightDetector } from '../../../models/equipment/medical/imaging/dr/upright-detector.js';
import { mobileDr } from '../../../models/equipment/medical/imaging/dr/mobile-dr.js';

export function furnishRadiography(rig, floor) {
  const x = 35.30, z = 2.93;
  // Building 14: keep the southwest sliding door and west viewing window
  // clear. Park the cart in the northwest bay, between the facade piers.
  rig.place(finishEquipment(ceilingTube(floor.ceiling)), x, z);
  for (const [device, deviceX, deviceZ] of [[imagingTable(), x, z], [uprightDetector(), x, 1.38], [mobileDr(), 32.70, 1.49]]) {
    rig.place(finishEquipment(device), deviceX, deviceZ);
    clinicalCollision(rig.collision, device);
    if (!rig.reserve(device.userData.clinicalFootprint, device.name)) throw new Error('DR 设备侵入原门洞：' + device.name);
  }
}

// Shared by equipment installation and wall-sign clearance, so late-added
// cabinets cannot cover posters that were already mounted on the same wall.
import fireSafety from '../../data/generated/fire-safety-data.json';
import { FIRE_CABINET } from '../../models/fixtures/fire-cabinet.js';

export function fireCabinetMounts(floor) {
  const data = fireSafety.floors.find(item => item.id === floor);
  if (!data) throw new RangeError(`缺少${floor}F消防设施CAD数据`);
  return data.hydrants.map(item => ({
    id: item.id, x: item.mount.at[0], z: item.mount.at[1], yaw: item.mount.yaw,
    width: item.mount.width, ...FIRE_CABINET, evidence: item.evidence,
  }));
}

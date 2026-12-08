// Shared by equipment installation and wall-sign clearance, so late-added
// cabinets cannot cover posters that were already mounted on the same wall.
import fireSafety from '../../data/generated/fire-safety-data.json';

export function fireCabinetMounts(floor) {
  const data = fireSafety.floors.find(item => item.id === floor);
  if (!data) throw new RangeError(`缺少${floor}F消防设施CAD数据`);
  return data.hydrants.map(item => ({
    id: item.id, x: item.at[0], z: item.at[1], yaw: item.yaw,
    normal: item.normal, width: .84, height: 1.16, y: 1.38, evidence: item.evidence,
  }));
}

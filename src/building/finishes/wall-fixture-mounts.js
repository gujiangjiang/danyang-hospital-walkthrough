// Shared by equipment installation and wall-sign clearance, so late-added
// cabinets cannot cover posters that were already mounted on the same wall.
import fireSafety from '../../data/generated/fire-safety-data.json';
import { FIRE_CABINET } from '../../models/fixtures/fire-cabinet.js';

export function fireCabinetMounts(floor) {
  const id = typeof floor === 'number' ? floor : floor.id;
  const data = fireSafety.floors.find(item => item.id === id);
  const hydrants = data?.hydrants ?? floor.access?.areas.flatMap(area => area.hydrants);
  if (!hydrants) throw new RangeError(`缺少${id}F消防设施CAD数据`);
  return hydrants.map(item => ({
    id: data ? item.id : item.id.replace('F3-', `F${id}-`),
    x: item.mount.at[0], z: item.mount.at[1], yaw: item.mount.yaw,
    width: item.mount.width, ...FIRE_CABINET, evidence: item.evidence,
    ...(data ? {} : { template: item.id, sourceFloor: 3 }),
  }));
}

import { restroomBlade } from '../../models/signage/restroom-blade.js';
import { RESTROOMS } from '../restrooms/public-layouts.js';
import { RESTROOM_BLADE_LAYOUTS } from './restroom-blade-layouts.js';

export function restroomBlades(group, floor) {
  for (const spec of RESTROOM_BLADE_LAYOUTS[floor.id] || []) {
    const accessible = spec.rooms.some(id => RESTROOMS[floor.id].find(room => room.id === id)?.type === 'accessible');
    const blade = restroomBlade({ accessible });
    blade.position.set(spec.at[0], floor.ceiling - .08 - blade.userData.restroomBlade.height / 2, spec.at[1]);
    blade.rotation.y = spec.yaw;
    Object.assign(blade.userData.restroomBlade, { id: spec.id, floor: floor.id, rooms: spec.rooms });
    group.add(blade);
  }
}

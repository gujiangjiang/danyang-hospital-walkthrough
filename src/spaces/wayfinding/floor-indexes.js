import { floorIndex } from '../../models/signage/floor-index.js';
import { currentLocation } from '../../models/signage/current-location.js';
import { floorIndexRows } from './floor-index-content.js';
import { FLOOR_INDEX_LAYOUTS } from './floor-index-layouts.js';

export function floorIndexes(group, floor) {
  for (const spec of FLOOR_INDEX_LAYOUTS[floor.id] || []) {
    const board = floorIndex({ floor, rows: floorIndexRows(spec.serves), at: spec.at, location: spec.location,
      width: spec.width, height: spec.height });
    board.position.set(spec.at[0], spec.y ?? 1.65, spec.at[1]); board.rotation.y = spec.yaw;
    Object.assign(board.userData.floorIndex, { id: spec.id, serves: spec.serves || [] });
    group.add(board);
    if (spec.map) {
      const map = currentLocation({ floor, location: spec.location, ...spec.map });
      map.position.set(spec.map.at[0], spec.map.y ?? 1.65, spec.map.at[1]); map.rotation.y = spec.yaw;
      Object.assign(map.userData.currentLocation, { id: spec.id, serves: spec.serves || [] });
      group.add(map);
    }
  }
}

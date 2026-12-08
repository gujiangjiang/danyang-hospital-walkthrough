import { floorIndex } from '../../models/signage/floor-index.js';
import { FLOOR_INDEX_ROWS } from './floor-index-content.js';
import { FLOOR_INDEX_LAYOUTS } from './floor-index-layouts.js';

export function floorIndexes(group, floor) {
  for (const spec of FLOOR_INDEX_LAYOUTS[floor.id] || []) {
    const board = floorIndex({ floor, rows: FLOOR_INDEX_ROWS, at: spec.at, location: spec.location,
      width: spec.width, height: spec.height ?? 1.64 });
    board.position.set(spec.at[0], spec.y ?? 1.68, spec.at[1]); board.rotation.y = spec.yaw;
    Object.assign(board.userData.floorIndex, { id: spec.id, serves: spec.serves || [] });
    group.add(board);
  }
}

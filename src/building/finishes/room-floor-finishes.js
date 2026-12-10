import { MAT } from '../../render/materials/palette.js';
import { finish } from '../../render/materials/finishes.js';
import { surface } from '../../render/geometry/mesh-primitives.js';

const publicHalls = {
  1: [
    [[9.0, 35.68], [24.6, 35.68], [27.55, 35.68], [27.55, 40.36], [24.58, 43.78], [8.64, 43.78]],
    [[34.64, 14.15], [48.52, 14.15], [48.52, 30.17], [34.64, 30.17]],
  ],
  2: [],
  3: [],
};

export function roomFinishPolygons(floor, room) {
  const polygons = floor.finishRooms?.[floor.rooms.indexOf(room.poly)];
  return polygons?.length ? polygons : [room.poly];
}

export function buildRoomFloorFinishes(group, floor) {
  for (const ring of publicHalls[floor.id]) surface(group, [ring], .004, MAT.stone, 2.38);
  const finishes = new Set();
  for (const room of floor.districts) {
    if (!room.poly || finishes.has(room.poly)) continue;
    const material = (room.wardBathroomAnte && !room.anteHasWashbasin) || ['ward', 'duty', 'office'].includes(room.kind) ? finish.warmVinyl
      : ['ct', 'dr', 'ecg', 'control', 'dsa'].includes(room.kind) ? finish.blueVinyl
      : ['or', 'resus', 'lab', 'sampling'].includes(room.kind) ? finish.greenVinyl
      : ['wc', 'wash', 'scrub'].includes(room.kind) ? MAT.tileFloor : null;
    if (!material) continue;
    const polygons = material === MAT.tileFloor ? roomFinishPolygons(floor, room) : [room.poly];
    for (const polygon of polygons) surface(group, polygon, .003, material, 2.3);
    finishes.add(room.poly);
  }
}

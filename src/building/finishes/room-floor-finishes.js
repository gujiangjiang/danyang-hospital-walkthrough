import { MAT } from '../../render/materials/palette.js';
import { finish } from '../../render/materials/finishes.js';
import { surface } from '../../render/geometry/mesh-primitives.js';
import { inPolygon } from '../../scene/spatial/polygons.js';
import { cashierFloorAprons } from '../openings/service-windows/cashier-layout.js';

// Pick the actual finished-floor component around each hall, including wall
// recesses and column cutouts, rather than approximating it with a rectangle.
const publicHalls = {
  1: [[17.157, 40], [43.7, 27.6]],
  2: [],
  3: [],
};

export function roomFinishPolygons(floor, room) {
  const polygons = floor.finishRooms?.[floor.rooms.indexOf(room.poly)];
  return polygons?.length ? polygons : [room.poly];
}

export function buildRoomFloorFinishes(group, floor) {
  for (const [x, z] of publicHalls[floor.id]) {
    const poly = floor.rooms.find(polygon => inPolygon(polygon, x, z));
    if (!poly) continue;
    // A lookup cell can connect through a drafting gap. Keep the hall's own
    // finish component so stone does not extend into a separate corridor.
    for (const polygon of roomFinishPolygons(floor, { poly }))
      if (inPolygon(polygon, x, z)) surface(group, polygon, .004, MAT.stone, 2.38);
  }
  // The low service window is recessed behind the original wall face; tile
  // must continue through that opening to the actual counter's base.
  for (const window of floor.windows.filter(window => window.type === 'cashier'))
    for (const polygon of cashierFloorAprons(window)) surface(group, polygon, .004, MAT.stone, 2.38);
  const finishes = new Set();
  for (const room of floor.districts) {
    if (!room.poly || finishes.has(room.poly)) continue;
    const material = (room.wardBathroomAnte && !room.anteHasWashbasin) || ['ward', 'duty', 'office'].includes(room.kind) ? finish.warmVinyl
      : ['ct', 'dr', 'ecg', 'control', 'dsa'].includes(room.kind) ? finish.blueVinyl
      : ['or', 'resus', 'lab', 'sampling'].includes(room.kind) ? finish.greenVinyl
      : ['wc', 'wash', 'scrub'].includes(room.kind) ? MAT.tileFloor : null;
    if (!material) continue;
    // Lookup cells leave a 40 mm navigation margin. Every room finish, not
    // just wet-area tile, must meet the actual wall/window/door boundary.
    for (const polygon of roomFinishPolygons(floor, room)) surface(group, polygon, .003, material, 2.3);
    finishes.add(room.poly);
  }
}

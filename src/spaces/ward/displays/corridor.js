import { inPolygon, rectangle } from '../../../scene/spatial/polygons.js';
import { wardCorridorMaterials } from '../../../render/screens/ward-corridor.js';
import { WARD_CORRIDOR_DISPLAYS, WARD_MESSAGES } from './corridor-layout.js';
import { corridorDisplay } from '../../../models/displays/ward-corridor-display.js';

export function furnishWardCorridorDisplays(rig, floor) {
  if (floor.id !== 3) return;
  for (const { id, x, z, yaw = Math.PI / 2 } of WARD_CORRIDOR_DISPLAYS) {
    // Cross the corridor at its centre; preserve 2.30 m below the enclosure.
    if (!floor.soffit.some(poly => inPolygon(poly, x, z))) throw new Error('走廊屏缺少吊顶：' + id);
    const bounds = rectangle(x, z, 2.0, .30, yaw);
    rig.defer('病房走廊信息屏', [Math.min(...bounds.map(p => p[0])), Math.min(...bounds.map(p => p[1])),
      Math.max(...bounds.map(p => p[0])), Math.max(...bounds.map(p => p[1]))], r => {
      const display = corridorDisplay(floor.ceiling, id, wardCorridorMaterials(WARD_MESSAGES));
      r.place(display, x, z, yaw);
    });
  }
}

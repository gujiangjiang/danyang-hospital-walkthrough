import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { inPolygon, polygonEdges, span } from '../../scene/spatial/polygons.js';
import { block, pane } from '../../render/geometry/mesh-primitives.js';
import { finishEquipment } from '../../render/geometry/finish-model.js';
import { windowProfile } from '../openings/window-assemblies.js';

export function addWallTileRun(group, edge, bottom, top) {
  return block(group, MAT.wallTile, edge.x, (bottom + top) / 2, edge.z, edge.length, top - bottom, .012, edge.yaw);
}

// 建筑15 WALL4024/4026 form the basin/shower corner. The room ring was
// shrunk for room lookup and has an extra 102 mm jog here. Follow the masonry
// and mitre the faces at their shared edges, 2 mm ahead of the bare wall.
const WOMEN_WASH_RETURN = [[48.982, 24.672], [48.982, 22.394], [50.450, 22.394],
  [50.450, 19.604], [50.594, 19.604]];
const nearWashReturn = ([x, z]) => x >= 49 && x < 50.50 && z >= 19.63 && z <= 24.634
  && (z <= 22.434 || x < 49.03);

// Tile the existing room faces only, splitting at the actual door/window jambs.
export function furnishBathroomFinishes(rig, floor) {
  const seen = new Set();
  const masonry = [...floor.walls, ...floor.columns];
  for (const room of floor.districts) {
    if (!room.poly || seen.has(room.poly) || !(room.kind === 'wc' || room.wardBathroomAnte && room.anteHasWashbasin || room.restroomAnte
      || room.sourceLabel === '盥洗间' || room.name.includes('更衣室卫生间'))) continue;
    seen.add(room.poly);
    const points = room.poly[0], xs = points.map(p => p[0]), zs = points.map(p => p[1]);
    rig.defer(room.name + ' · 墙砖', [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], rig => {
      const root = new THREE.Group(); root.name = room.name + ' · 防水墙砖';
      const details = root.userData.bathroomFinish = {
        name: room.name, poly: room.poly, floor: floor.id, panels: 0, windowPanels: 0, runs: [],
      };
      const record = ({ x, z, length, yaw }, top, window = false) => {
        details.runs.push({ x, z, width: length, yaw, top });
        details.panels++;
        if (window) details.windowPanels++;
      };
      const measuredReturn = floor.id === 2 && room.name === '女更衣室卫生间/淋浴间';
      if (measuredReturn) for (let i = 1; i < WOMEN_WASH_RETURN.length; i++) {
        const edge = span(WOMEN_WASH_RETURN[i - 1], WOMEN_WASH_RETURN[i]);
        pane(root, MAT.wallTile, edge.x, 1.201, edge.z, edge.length, 2.398, edge.yaw);
        record(edge, 2.40);
      }
      for (const [a, b] of polygonEdges(room.poly)) {
        if (measuredReturn && nearWashReturn(a) && nearWashReturn(b)) continue;
        const edge = span(a, b); if (edge.length < .06) continue;
        let nx = -edge.dz, nz = edge.dx;
        if (!inPolygon(room.poly, edge.x + nx * .025, edge.z + nz * .025)) { nx = -nx; nz = -nz; }
        const project = p => (p[0] - a[0]) * edge.dx + (p[1] - a[1]) * edge.dz;
        const gap = (opening, other = span(opening.a, opening.b)) =>
          Math.abs((other.x - edge.x) * nx + (other.z - edge.z) * nz) - (opening.depth || .18) / 2;
        const near = opening => {
          const other = span(opening.a, opening.b);
          // The simplified room ring can pull away from the true exterior
          // jamb (建筑15西侧女卫生间). Still split at the real glass opening.
          return Math.abs(edge.dx * other.dx + edge.dz * other.dz) > .98
            && gap(opening, other) < (opening.outside ? .18 : .08);
        };
        const openings = [...floor.doors.map(d => ({ ...d, door: true })), ...floor.windows].filter(near);
        const cuts = [0, edge.length];
        for (const opening of openings) for (const t of [Math.min(project(opening.a), project(opening.b)) - .05,
          Math.max(project(opening.a), project(opening.b)) + .05]) if (t > 0 && t < edge.length) cuts.push(t);
        cuts.sort((a, b) => a - b);
        for (let i = 0; i + 1 < cuts.length; i++) {
          const low = cuts[i], high = cuts[i + 1], t = (low + high) / 2;
          if (high - low < .012) continue;
          const x = a[0] + edge.dx * t, z = a[1] + edge.dz * t;
          // The short piece on the basin side of M1023 is part of the
          // measured return above. Keep the opposite jamb and diagonal wall.
          if (measuredReturn && x < 50.61 && z < 19.65) continue;
          const covering = openings.filter(o => t >= Math.min(project(o.a), project(o.b)) - .05
            && t <= Math.max(project(o.a), project(o.b)) + .05);
          if (covering.some(o => o.door)) continue;
          const window = covering.find(o => !o.door);
          // A cutout on an offset room ring can lack backing altogether;
          // keep the finished window sill instead of floating a tile across it.
          if ((!window || gap(window) > .08) && !masonry.some(poly => inPolygon(poly, x - nx * .055, z - nz * .055))) continue;
          const top = window ? Math.min(.84, windowProfile(floor, window).low) : 2.40;
          if (top < .10) continue;
          const strip = { x: x + nx * .008, z: z + nz * .008, length: high - low - .002, yaw: edge.yaw, dx: edge.dx, dz: edge.dz };
          addWallTileRun(root, strip, .025, top);
          record(strip, top, Boolean(window));
        }
      }
      rig.group.add(finishEquipment(root));
    });
  }
}

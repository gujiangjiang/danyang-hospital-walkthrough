import * as THREE from 'three';
import source from '../../../data/generated/plan-data.json';
import { MAT } from '../../../render/materials/palette.js';
import { finish } from '../../../render/materials/finishes.js';
import { batch } from '../../../render/geometry/batch.js';
import { block } from '../../../render/geometry/mesh-primitives.js';
import { LOBBY_COLUMN_SLEEVES } from '../../../building/structure/lobby-enclosure.js';
import { benchRow, benchRowSize } from '../../../models/furniture/seating/waiting-bench.js';
import { selfKiosk } from '../../../models/equipment/office/self-service-kiosk.js';

// User-confirmed side supply outlets on the north spandrel below the inner
// windows. Bay widths follow the CAD piers; grille height is preview fit-out.
export function lobbySupplyGrilles(floor) {
  if (floor.id !== 1) return [];
  return source.floors[1].windows.filter(w => w.lobbyWindow).map(w => {
    let left = w.a[0] + .12, right = w.b[0] - .12;
    for (const { bounds: [x, , X] } of LOBBY_COLUMN_SLEEVES) {
      if (left > x && left < X) left = X + .12;
      if (right > x && right < X) right = x - .12;
    }
    return { x: (left + right) / 2, z: floor.atrium[0][1] + .215 / 2,
      width: right - left, low: 3.78, high: 4.03, depth: .055 };
  });
}

export function buildLobbySupplyGrilles(parent, floor) {
  for (const spec of lobbySupplyGrilles(floor)) {
    const { x, z, width, low, high, depth } = spec, height = high - low;
    const group = new THREE.Group(); group.name = '住院门厅 · 窗下侧送风口';
    group.position.set(x, (low + high) / 2, z);
    group.userData.lobbySupplyGrille = spec; parent.add(group);
    // A real recessed dark plenum, with pitched blades and flush trim. The
    // spandrel is absent inside this opening, rather than painted black.
    block(group, MAT.darkMetal, 0, 0, -depth + .006, width, height, .012);
    for (const side of [-1, 1]) {
      block(group, MAT.aluminium, side * (width / 2 - .010), 0, -.020, .020, height, .052);
      block(group, MAT.aluminium, 0, side * (height / 2 - .010), -.020, width, .020, .052);
    }
    for (let i = 0; i < 6; i++) {
      const blade = block(group, finish.fixture, 0, -.087 + i * .035, -.016, width - .04, .010, .036);
      blade.rotation.x = -.36;
    }
    const bays = Math.ceil(width / 1.25);
    for (let i = 1; i < bays; i++)
      block(group, MAT.aluminium, (i / bays - .5) * width, 0, -.012, .012, height - .04, .036);
    batch(group);
    group.traverse(mesh => { if (mesh.isMesh) mesh.userData.keepSeparate = true; });
  }
}

const INPATIENT_SERVICES = [['住院', '入院服务'], ['缴费', '住院费用'], ['查询', '费用清单'], ['指引', '院内导览']];

export function furnishInpatientLobby(rig, floor) {
  if (floor.id !== 1) return;
  const east = Math.PI / 2, west = -east;
  // 建筑14 FF-活动家具12701–12760/13508–13531: the two NW rows.
  // FF-活动家具12699/13532: the two south side waiting places.
  for (const [name, x, z, yaw] of [
    ['西北靠墙', 35.31, 18.29, east], ['西北外排', 36.60, 18.29, east],
    ['西南', 36.06, 26.67, east], ['东南', 47.21, 26.67, west],
  ]) {
    rig.signs.reserveLowRoute(x, z, ...benchRowSize(2), yaw);
    rig.defer('探视门厅候诊椅', [x - .3, z - 1.64, x + .3, z + 1.64], r => {
      const row = benchRow(2);
      row.name = `探视门厅 · ${name}候诊椅`;
      if (!r.place(row, x, z, yaw, benchRowSize(2))) throw new Error('门厅候诊椅与原图净空冲突：' + row.name);
    });
  }

  // FF-活动家具27294–27301、27840: two west-side and three north-side
  // terminal positions. Point each group into the lobby from its wall.
  // Offset the northern west-side terminal to leave the F1-H07 face clear.
  for (const [bounds, yaw, positions] of [
    [[35.48, 20.08, 36.06, 22.65], east, [[35.75, 20.40], [35.75, 22.35]]],
    [[43.45, 14.52, 45.98, 15.10], 0, [[43.78, 14.83], [44.73, 14.83], [45.68, 14.83]]],
  ]) {
    rig.signs.reserveLowRoute((bounds[0] + bounds[2]) / 2, (bounds[1] + bounds[3]) / 2,
      bounds[2] - bounds[0], bounds[3] - bounds[1]);
    rig.defer('探视门厅自助终端', bounds, r => {
      for (const [x, z] of positions) {
        const terminal = selfKiosk({ area: '住院部门厅', services: INPATIENT_SERVICES });
        if (!r.place(terminal, x, z, yaw, [.56, .51])) throw new Error('住院自助终端与原图净空冲突：' + [x, z]);
      }
    });
  }
}

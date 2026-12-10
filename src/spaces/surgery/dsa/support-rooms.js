import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { block, pane } from '../../../render/geometry/mesh-primitives.js';
import { rectangle } from '../../../scene/spatial/polygons.js';
import { cylinder, tube } from '../../../render/geometry/component-primitives.js';
import { finishEquipment } from '../../../render/geometry/finish-model.js';
import { lockers } from '../../../models/furniture/storage/lockers.js';
import { dutyBed } from '../../../models/furniture/beds/staff-duty-bed.js';
import { addWallTileRun } from '../../../building/finishes/bathroom-wall-tiles.js';
import { addSlottedFloorDrain } from '../../../models/sanitary/floor-drain.js';
import { installCubicleDoor } from '../../restrooms/cubicle-doors.js';
import { seatedToilet } from '../../../models/sanitary/seated-toilet.js';

const HALF = Math.PI / 2;

// 建筑15 fur18511–18554 / FF-活动家具18555–18594: one transverse
// bed, head west, and four metal lockers along each room's south wall.
// Inset the source furniture slightly to clear the finished wall faces.
function dutyRoom(rig, id, south) {
  const bed = dutyBed(.884, 1.99);
  bed.name = 'DSA值班室/更衣室 · 单人床';
  bed.userData.dsaSupport = { id, role: 'bed' };
  if (!rig.place(bed, 26.225, south - .472, HALF, [.884, 1.99]))
    throw new Error('DSA值班床无法按原图安装：' + id);
  const cabinet = lockers(4);
  cabinet.scale.x = 1.60 / 1.68;
  cabinet.name = 'DSA值班室/更衣室 · 四格金属更衣柜';
  cabinet.userData.dsaSupport = { id, role: 'lockers', compartments: 4 };
  cabinet.userData.changingLocker = { id: `dsa-${id}`, row: 0, compartments: 4 };
  if (!rig.place(finishEquipment(cabinet), 24.375, south - .28, Math.PI, [1.60, .50]))
    throw new Error('DSA金属更衣柜无法按原图安装：' + id);
}

function bathroom(rig) {
  const root = new THREE.Group();
  root.name = 'DSA卫生间/淋浴间 · 原图卫浴装修';
  root.userData.dsaBathroom = true;
  // A-LATRINE18482–18491: two partitions and two 600 mm paired entries.
  // Show both pairs fully open; collision follows the visible leaves.
  const panel = (name, x, z, width, yaw = 0) => {
    const item = new THREE.Group();
    item.name = 'DSA卫浴 · ' + name;
    item.userData.dsaBathroomPartition = { door: false, width };
    // The board fits BETWEEN the two 24 mm stiles. A full-width board has
    // coincident end/top faces with the metal and flickers along every edge.
    block(item, MAT.laminate, 0, 1.06, 0, width - .048, 1.86, .025);
    block(item, MAT.aluminium, 0, 2.005, 0, width, .03, .033);
    for (const side of [-1, 1]) block(item, MAT.aluminium, side * (width / 2 - .012), 1.06, 0, .024, 1.86, .033);
    for (const side of [-1, 1]) cylinder(item, MAT.steel, side * (width / 2 - .045), .068, 0, .016, .136);
    const footprint = rectangle(x, z, width, .033, yaw);
    if (!rig.reserve(footprint, item.name)) throw new Error('DSA卫浴隔间侵入入口：' + name);
    item.position.set(x, 0, z); item.rotation.y = yaw;
    root.add(finishEquipment(item)); rig.collision.add([footprint]);
  };
  // Finished panels meet with small joints so their caps do not overlap.
  for (const x of [24.88, 26.18]) panel('南北向隔板', x, 36.685, 1.31, HALF);
  for (const [x, width] of [[25.055, .35], [26.18, .70], [27.275, .29]])
    panel('隔间前板', x, 36.009, width);
  for (const [name, left, right] of [['淋浴', 25.231, 25.827], ['厕位', 26.534, 27.130]]) {
    for (const [side, x, angle] of [['左', left, HALF], ['右', right, -HALF]]) {
      const width = (right - left) / 2;
      const item = installCubicleDoor(rig, root, `DSA卫浴 · ${name}${side}门 · 敞开`,
        [x, 36.009], [(left + right) / 2, 36.009], angle);
      item.userData.dsaBathroomPartition = { door: true, width };
    }
  }
  const toilet = finishEquipment(seatedToilet());
  toilet.name = 'DSA卫浴 · 坐便器';
  toilet.userData.dsaSupport = { id: 'bathroom', role: 'toilet' };
  if (!rig.place(toilet, 26.831, 36.955, Math.PI, [.43, .76]))
    throw new Error('DSA坐便器无法按原图安装');

  // Retain the surveyed west-wall hand basin from cadWashbasins. Add its
  // mirror and hygiene fittings, keeping the original M1023 doorway clear.
  pane(root, MAT.mirror, 23.555, 1.68, 36.857, .58, .70, HALF);
  block(root, MAT.aluminium, 23.549, 1.68, 36.857, .018, .74, .62);
  tube(root, [[23.56, 1.32, 36.29], [23.65, 1.32, 36.29], [23.65, 1.32, 36.55], [23.56, 1.32, 36.55]], .012, MAT.chrome);
  block(root, MAT.bedSheet, 23.66, 1.14, 36.42, .016, .35, .20);

  const shower = new THREE.Group(); shower.name = 'DSA卫浴 · 壁挂淋浴与地漏';
  shower.userData.dsaSupport = { id: 'bathroom', role: 'shower' };
  cylinder(shower, MAT.chrome, 25.531, 1.16, 37.325, .045, .035, 'z');
  tube(shower, [[25.531, 1.16, 37.30], [25.531, 1.96, 37.30], [25.531, 2.10, 37.04]], .014, MAT.chrome);
  const head = cylinder(shower, MAT.chrome, 25.531, 2.075, 37.04, .085, .025);
  head.rotation.x = -.25;
  tube(shower, [[25.57, 1.15, 37.30], [25.69, .74, 37.24], [25.79, 1.27, 37.30]], .009, MAT.chrome);
  block(shower, MAT.corian, 26.03, 1.14, 37.20, .20, .025, .25);
  block(shower, MAT.plasticWhite, 26.03, 1.23, 37.23, .055, .15, .065);
  // 建筑15图层0路径48026：淋浴隔间圆栅。
  addSlottedFloorDrain(shower, 25.995, 37.302);
  root.add(finishEquipment(shower));
  block(root, MAT.plasticWhite, 27.395, 1.0, 36.62, .055, .13, .13);
  cylinder(root, MAT.bedSheet, 27.35, 1.0, 36.62, .05, .09, 'x');

  // Tile only the original solid runs, stopping at the door, column and
  // exterior window. No new masonry or changed room boundaries.
  for (const [x, z, width, yaw] of [[25.485, 37.36, 3.79, 0], [23.54, 36.70, 1.30, HALF],
    [27.43, 36.57, 1.59, HALF], [25.925, 34.737, 3.0, 0]]) {
    addWallTileRun(root, { x, z, length: width, yaw }, 0, 2.40);
  }
  rig.group.add(finishEquipment(root));
}

export function furnishDsaSupportRooms(rig, floor) {
  if (floor.id !== 2) return;
  rig.defer('DSA北侧值班室/更衣室', [23.4, 29.9, 27.6, 32.2], r => dutyRoom(r, 'north', 32.072));
  rig.defer('DSA南侧值班室/更衣室', [23.4, 32.2, 27.6, 34.6], r => dutyRoom(r, 'south', 34.472));
  rig.defer('DSA卫生间/淋浴间', [23.4, 34.6, 27.6, 37.5], bathroom);
}

import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { block } from '../../../render/geometry/mesh-primitives.js';
import { rectangle } from '../../../scene/spatial/polygons.js';
import { cylinder, tube } from '../../../render/geometry/component-primitives.js';
import { finishEquipment } from '../../../render/geometry/finish-model.js';
import { squatToilet } from '../../../models/sanitary/squat-toilet.js';
import { addSlottedFloorDrain } from '../../../models/sanitary/floor-drain.js';
import { CUBICLE_DOOR_END_GAPS, CUBICLE_DOOR_THICKNESS, CUBICLE_POST_FOOT, cubicleDoor } from '../../../models/sanitary/cubicle-door.js';

const diagonal = -3 * Math.PI / 4;
// 建筑15: PM-成品隔断9380–9584, sanitary outlines9389–9434 /
// 9503–9565 and shower symbols9377/9571/9574. The surveyed basins are
// installed by cadWashbasins; each suite retains its own original M1023 door.
export const CHANGING_BATHROOMS = [
  { id: 'women', name: '女更衣室卫生间/淋浴间', bounds: [49.0, 19.64, 54.11, 24.75],
    toilets: [[49.50, 24.13, Math.PI / 2], [52.70, 24.13, -Math.PI / 2]],
    showers: [[49.10, 22.90, Math.PI / 2], [53.443, 21.427, diagonal]],
    // 图层0路径47998、48005、48012：两个淋浴隔间及洗手区的圆栅。
    drains: [[53.947, 21.296], [49.223, 22.536], [50.624, 21.338]],
    entries: [[50.178, 23.02, Math.PI / 2, .60], [50.178, 24.13, Math.PI / 2, .60],
      [52.01, 24.13, -Math.PI / 2, .60], [52.90, 20.88, diagonal, .70]],
    panels: [[[48.982, 23.575], [50.178, 23.575]]] },
  { id: 'men', name: '男更衣室卫生间/淋浴间', bounds: [52.64, 16.14, 57.64, 21.14],
    toilets: [[57.00, 17.74, diagonal], [56.36, 18.38, diagonal], [55.73, 19.01, diagonal]],
    showers: [[55.12, 19.75, diagonal], [54.345, 20.525, diagonal]],
    // 图层0路径47984、47991、48019：最后一点按完成面内退40毫米。
    drains: [[55.560, 19.683], [54.781, 20.462], [55.03, 17.305]],
    entries: [[56.53, 17.21, diagonal, .60], [55.89, 17.85, diagonal, .60],
      [55.25, 18.48, diagonal, .60], [54.55, 19.19, diagonal, .70], [53.78, 19.96, diagonal, .70]],
    panels: [] },
];

function shower() {
  const root = new THREE.Group(); root.name = '壁挂淋浴';
  cylinder(root, MAT.chrome, 0, 1.16, 0, .045, .035, 'z');
  tube(root, [[0, 1.16, .02], [0, 1.96, .02], [0, 2.10, .28]], .014, MAT.chrome);
  const head = cylinder(root, MAT.chrome, 0, 2.075, .28, .085, .025); head.rotation.x = .25;
  tube(root, [[.04, 1.15, .02], [.16, .74, .08], [.26, 1.27, .02]], .009, MAT.chrome);
  block(root, MAT.corian, .30, 1.12, .08, .20, .025, .18);
  return finishEquipment(root);
}

export function furnishChangingBathrooms(rig, floor) {
  if (floor.id !== 2) return;
  for (const room of CHANGING_BATHROOMS) rig.defer(room.name, room.bounds, rig => {
    const put = (item, role, x, z, yaw) => {
      item.name = `${room.name} · ${role}`;
      item.userData.changingBathroom = { id: room.id, role };
      item.position.set(x, 0, z); item.rotation.y = yaw; rig.group.add(finishEquipment(item));
    };
    for (const [x, z, yaw] of room.toilets) {
      const toilet = squatToilet(); toilet.scale.set(.79, 1, .82);
      put(toilet, '蹲式厕位', x, z, yaw);
      rig.collision.add([rectangle(x, z, .43, .60, yaw)], null, .10);
    }
    for (const [x, z, yaw] of room.showers) put(shower(), '淋浴房', x, z, yaw);
    for (const [x, z] of room.drains) addSlottedFloorDrain(rig.group, x, z);
    // Source dividers live in floor.partitions and therefore in the map too.
    // Add the short west divider and fully open doors with matching collision.
    for (const [a, b] of room.panels) {
      const dx = b[0] - a[0], dz = b[1] - a[1], width = Math.hypot(dx, dz), yaw = -Math.atan2(dz, dx);
      const panel = new THREE.Group(); block(panel, MAT.laminate, 0, 1.06, 0, width, 1.86, .025);
      for (const x of [-(width / 2 - .09), width / 2 - .045]) cylinder(panel, MAT.steel, x, .07, 0, .016, .14);
      put(panel, '厕位隔板', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, yaw);
      rig.collision.add([rectangle((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, width, .025, yaw)]);
    }
    for (const [x, z, yaw, width] of room.entries) {
      const hingeX = x - Math.cos(yaw) * width / 2;
      const hingeZ = z + Math.sin(yaw) * width / 2;
      const openYaw = yaw + Math.PI / 2;
      put(cubicleDoor(width), '隔间门（敞开）', hingeX, hingeZ, openYaw);
      rig.collision.add([rectangle(hingeX, hingeZ, CUBICLE_POST_FOOT, CUBICLE_POST_FOOT, openYaw)]);
      const leafX = hingeX + Math.cos(openYaw) * width / 2;
      const leafZ = hingeZ - Math.sin(openYaw) * width / 2;
      rig.collision.add([rectangle(leafX, leafZ, width - CUBICLE_DOOR_END_GAPS, CUBICLE_DOOR_THICKNESS, openYaw)]);
    }
  });
}

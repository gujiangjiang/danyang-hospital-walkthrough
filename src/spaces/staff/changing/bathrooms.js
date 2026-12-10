import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { block } from '../../../render/geometry/mesh-primitives.js';
import { rectangle, span } from '../../../scene/spatial/polygons.js';
import { cylinder, tube } from '../../../render/geometry/component-primitives.js';
import { finishEquipment } from '../../../render/geometry/finish-model.js';
import { squatToilet } from '../../../models/sanitary/squat-toilet.js';
import { addSlottedFloorDrain } from '../../../models/sanitary/floor-drain.js';
import { installCubicleDoor } from '../../restrooms/cubicle-doors.js';

const HALF = Math.PI / 2;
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
    // Hinge and latch ends follow 9382/9383, 9408–9417 and 9435–9442.
    entries: [[[50.178, 23.321], [50.178, 22.720], HALF], [[50.178, 24.430], [50.178, 23.829], HALF],
      [[52.011, 24.430], [52.011, 23.829], -HALF], [[53.085, 20.646], [52.663, 21.069], HALF]],
    panels: [[[48.982, 23.575], [50.166, 23.575]], [[50.178, 22.392], [50.178, 22.720]],
      [[50.178, 23.321], [50.178, 23.829]], [[50.178, 24.430], [50.178, 24.685]],
      [[48.982, 24.685], [50.165, 24.685]], [[52.011, 23.574], [52.011, 23.829]],
      [[52.011, 24.430], [52.011, 24.672]], [[53.264, 20.469], [53.085, 20.646]],
      [[52.600, 21.149], [52.663, 21.069]]] },
  { id: 'men', name: '男更衣室卫生间/淋浴间', bounds: [52.64, 16.14, 57.64, 21.14],
    toilets: [[57.00, 17.74, diagonal], [56.36, 18.38, diagonal], [55.73, 19.01, diagonal]],
    showers: [[55.12, 19.75, diagonal], [54.345, 20.525, diagonal]],
    // 图层0路径47984、47991、48019：最后一点按完成面内退40毫米。
    drains: [[55.560, 19.683], [54.781, 20.462], [55.03, 17.305]],
    // Short fixed fronts from 9541–9546 and 9567–9584. The long dividers
    // already come from the CAD partitions and continue behind these fronts.
    entries: [[[56.735, 16.997], [56.312, 17.421], HALF], [[56.100, 17.632], [55.677, 18.056], HALF],
      [[55.465, 18.267], [55.042, 18.691], HALF], [[54.335, 19.397], [54.758, 18.974], -HALF],
      [[53.556, 20.176], [53.981, 19.752], -HALF]],
    panels: [[[56.841, 16.891], [56.735, 16.997]], [[56.312, 17.421], [56.100, 17.632]],
      [[55.677, 18.056], [55.465, 18.267]], [[55.042, 18.691], [54.758, 18.974]],
      [[54.335, 19.397], [53.981, 19.752]], [[53.556, 20.176], [53.380, 20.352]]] },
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
    // Fit the missing short fronts against the main dividers, then hang the
    // leaves from the actual end of each fixed front.
    for (const [a, b] of room.panels) {
      const { x, z, length, yaw } = span(a, b);
      const panel = new THREE.Group(); block(panel, MAT.laminate, 0, 1.067, 0, length, 1.856, .025);
      for (const t of length > .5 ? [-.42, .42] : [0]) cylinder(panel, MAT.steel, length * t, .075, 0, .015, .15);
      put(panel, '厕位隔板', x, z, yaw);
      rig.collision.add([rectangle(x, z, length, .025, yaw)]);
    }
    for (const [hinge, latch, angle] of room.entries) {
      const role = '隔间门（敞开）';
      const door = installCubicleDoor(rig, rig.group, `${room.name} · ${role}`, hinge, latch, angle);
      door.userData.changingBathroom = { id: room.id, role };
    }
  });
}

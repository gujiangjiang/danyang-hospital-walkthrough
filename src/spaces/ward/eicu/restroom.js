import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { block } from '../../../render/geometry/mesh-primitives.js';
import { rectangle } from '../../../scene/spatial/polygons.js';
import { finishEquipment } from '../../../render/geometry/finish-model.js';
import { cylinder, tube } from '../../../render/geometry/component-primitives.js';
import { addSlottedFloorDrain } from '../../../models/sanitary/floor-drain.js';

// 建筑16 PM-成品隔断9736–9751：原结构房间内的成品隔间。
// 隔间门按完全敞开姿态展示，碰撞跟随实物；外侧原M1023门保留交互。
export function furnishEicuRestroom(rig, floor) {
  if (floor.id !== 3) return;
  const root = new THREE.Group(); root.name = 'EICU卫生间 · 原图成品隔间';
  root.userData.eicuRestroom = { toiletEntry: [12.205, 12.806, 38.17], showerEntry: [13.11, 37.27, 37.87] };
  const panel = (name, x, z, width, depth, yaw = 0, door = false) => {
    const footprint = rectangle(x, z, width, depth, yaw);
    if (!rig.reserve(footprint, name)) throw new Error('EICU成品隔间占用原入口：' + name);
    const item = new THREE.Group(); item.name = name;
    item.userData.eicuPartition = { door, width, depth };
    block(item, MAT.laminate, 0, 1.05, 0, width, 1.86, depth);
    block(item, MAT.aluminium, 0, 1.995, 0, width, .03, depth + .008);
    if (door) block(item, MAT.chrome, width / 2 - .07, 1.10, depth / 2 + .016, .035, .08, .025);
    item.position.set(x, 0, z); item.rotation.y = yaw; root.add(finishEquipment(item));
    rig.collision.add([footprint]);
  };
  panel('厕位西侧短隔板', 12.1675, 38.17, .075, .025);
  panel('厕位北侧隔板', 13.538, 38.17, 1.464, .025);
  // Stop the fixed panel/cap short of the open leaf and the perpendicular
  // toilet panel. Flush, intersecting caps used to fight at both corners.
  panel('淋浴北侧隔板', 13.702, 37.17, 1.136, .025);
  panel('淋浴西侧短隔板', 13.11, 37.99, .24, .025, Math.PI / 2);
  panel('厕位门 · 敞开', 13.106, 38.132, .60, .025, 0, true);
  panel('淋浴门 · 敞开', 13.11, 36.97, .60, .025, Math.PI / 2, true);
  const shower = new THREE.Group(); shower.name = 'EICU卫生间 · 壁挂淋浴及地漏';
  cylinder(shower, MAT.chrome, 14.225, 1.26, 37.67, .045, .025, 'x');
  tube(shower, [[14.22, 1.26, 37.67], [14.22, 1.88, 37.67], [14.03, 2.02, 37.67]], .012, MAT.chrome);
  const head = cylinder(shower, MAT.chrome, 14.03, 1.995, 37.67, .075, .025);
  head.rotation.z = -.3;
  addSlottedFloorDrain(shower, 13.70, 37.70);
  root.add(finishEquipment(shower)); rig.group.add(root);
}

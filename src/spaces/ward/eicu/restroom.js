import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { block } from '../../../render/geometry/mesh-primitives.js';
import { rectangle } from '../../../scene/spatial/polygons.js';
import { finishEquipment } from '../../../render/geometry/finish-model.js';
import { cylinder, tube } from '../../../render/geometry/component-primitives.js';
import { addSlottedFloorDrain } from '../../../models/sanitary/floor-drain.js';
import { installCubicleDoor } from '../../restrooms/cubicle-doors.js';

// 建筑16 PM-成品隔断9736–9751：原结构房间内的成品隔间。
// 隔间门按完全敞开姿态展示，碰撞跟随实物；外侧原M1023门保留交互。
export function furnishEicuRestroom(rig, floor) {
  if (floor.id !== 3) return;
  const root = new THREE.Group(); root.name = 'EICU卫生间 · 原图成品隔间';
  root.userData.eicuRestroom = { toiletEntry: [12.205, 12.806, 38.17], showerEntry: [13.11, 37.27, 37.87] };
  const panel = (name, x, z, width, depth, yaw = 0) => {
    const footprint = rectangle(x, z, width, depth, yaw);
    if (!rig.reserve(footprint, name)) throw new Error('EICU成品隔间占用原入口：' + name);
    const item = new THREE.Group(); item.name = name;
    item.userData.eicuPartition = { door: false, width, depth };
    block(item, MAT.laminate, 0, 1.05, 0, width, 1.86, depth);
    block(item, MAT.aluminium, 0, 1.995, 0, width, .03, depth + .008);
    for (const t of width > .5 ? [-.43, .43] : [0]) cylinder(item, MAT.steel, t * width, .062, 0, .014, .124);
    item.position.set(x, 0, z); item.rotation.y = yaw; root.add(finishEquipment(item));
    rig.collision.add([footprint]);
  };
  panel('厕位西侧短隔板', 12.149, 38.17, .112, .025);
  panel('厕位北侧隔板', 13.538, 38.17, 1.464, .025);
  panel('淋浴北侧隔板', 13.6985, 37.17, 1.143, .025);
  panel('淋浴西侧短隔板', 13.11, 38.012, .282, .025, Math.PI / 2);
  panel('淋浴入口北侧收边', 13.11, 37.214, .112, .025, Math.PI / 2);
  for (const [name, hinge, latch, angle] of [
    ['厕位门 · 敞开', [12.205, 38.17], [12.806, 38.17], Math.PI / 2],
    ['淋浴门 · 敞开', [13.11, 37.27], [13.11, 37.871], Math.PI],
  ]) {
    const item = installCubicleDoor(rig, root, name, hinge, latch, angle);
    item.userData.eicuPartition = { door: true, width: .601, depth: .025 };
  }
  const shower = new THREE.Group(); shower.name = 'EICU卫生间 · 壁挂淋浴及地漏';
  cylinder(shower, MAT.chrome, 14.225, 1.26, 37.67, .045, .025, 'x');
  tube(shower, [[14.22, 1.26, 37.67], [14.22, 1.88, 37.67], [14.03, 2.02, 37.67]], .012, MAT.chrome);
  const head = cylinder(shower, MAT.chrome, 14.03, 1.995, 37.67, .075, .025);
  head.rotation.z = -.3;
  addSlottedFloorDrain(shower, 13.70, 37.70);
  root.add(finishEquipment(shower)); rig.group.add(root);
}

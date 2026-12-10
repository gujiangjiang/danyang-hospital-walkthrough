import { cubicleDoor } from '../../models/sanitary/cubicle-door.js';
import { finishEquipment } from '../../render/geometry/finish-model.js';
import { span } from '../../scene/spatial/polygons.js';

export function installCubicleDoor(rig, parent, name, hinge, latch, angle) {
  const { length, yaw, dx, dz } = span(hinge, latch);
  const door = cubicleDoor(length, angle);
  const [x, z] = hinge;
  door.name = name; door.position.set(x, 0, z); door.rotation.y = yaw;
  for (const ring of door.userData.cubicleFootprints) {
    const footprint = ring.map(([u, v]) => [x + dx * u - dz * v, z + dz * u + dx * v]);
    if (!rig.reserve(footprint, name)) throw new Error('成品隔间门侵入原入口：' + name);
    rig.collision.add([footprint]);
  }
  parent.add(finishEquipment(door));
  return door;
}

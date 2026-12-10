import * as THREE from 'three';
import { block } from '../../render/geometry/mesh-primitives.js';
import { finish } from '../../render/materials/finishes.js';
import { MAT } from '../../render/materials/palette.js';
import { sign } from '../../models/signage/framed-sign.js';
import { rectangle, span } from '../../scene/spatial/polygons.js';
import { floorLabel } from '../../data/floor-levels.js';

export function lockedAccessDoor(parent, world, { a, b, normal, name }) {
  const edge = span(a, b), height = 2.15;
  const door = new THREE.Group();
  door.name = `${floorLabel(world.floor.id)} · ${name}（锁定）`;
  door.position.set(edge.x, 0, edge.z); door.rotation.y = Math.atan2(...normal);
  parent.add(door);
  block(door, finish.fireDoorLeaf, 0, height / 2, 0, edge.length, height, .065);
  for (const side of [-1, 1]) block(door, finish.doorFrame, side * edge.length / 2,
    (height - .0225) / 2, .02, .045, height - .0225, .095);
  block(door, finish.doorFrame, 0, height, .02, edge.length + .045, .045, .095);
  block(door, MAT.steel, -.34, 1.02, .055, .10, .028, .03);
  const message = `${floorLabel(world.floor.id)} 区域暂未开放，出口门已锁定。可乘电梯或沿楼梯返回开放楼层。`;
  sign(door, 0, 1.53, .052, 0, Math.min(.94, edge.length - .12), .38,
    '区域暂未开放', '出口门已锁定 · 请返回', { kind: 'tall', theme: 'staff' });
  const control = { type: 'lockedDoor', x: edge.x, z: edge.z, range: 1.65,
    label: '出口门已锁定 · 区域暂未开放', message,
    canReach: p => (p.x - edge.x) * normal[0] + (p.z - edge.z) * normal[1] > 0 };
  world.exhibits.push(control);
  world.collision.add([rectangle(edge.x, edge.z, edge.length, .10, edge.yaw)]);
  door.userData.lockedAccess = { floor: world.floor.id, name, a, b, normal };
  return door;
}

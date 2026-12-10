import * as THREE from 'three';
import { block } from '../../render/geometry/mesh-primitives.js';
import { batch } from '../../render/geometry/batch.js';
import { reusableModel } from '../../render/resources.js';
import { finish } from '../../render/materials/finishes.js';
import { MAT } from '../../render/materials/palette.js';
import { sign } from '../../models/signage/framed-sign.js';
import { buildDoorLeaves } from '../../models/doors/door-leaves.js';
import { DOOR_FRAME_FACE, doorLeafHeight } from './door-specs.js';
import { cladOpening } from './opening-returns.js';
import { createDoorMotion } from '../../interaction/doors/door-motion.js';
import { registerDoorCollision } from '../../interaction/doors/door-collision.js';
import { rectangle, span } from '../../scene/spatial/polygons.js';
import { floorLabel, STOREY } from '../../data/floor-levels.js';

function passageModel(item, width, high, top) {
  const depth = item.depth || .18, jamb = DOOR_FRAME_FACE;
  const key = JSON.stringify(['transport-door', width, high, top, depth, item.pair, item.split]);
  return reusableModel(key, () => {
    const node = new THREE.Group(), fixed = new THREE.Group(); node.add(fixed);
    // Meet the next floor without a coplanar cap showing through its finish.
    // The same opening return keeps the soffit and caps below roof slabs.
    cladOpening(fixed, MAT.wall, [rectangle(0, 0, width, depth)], high + jamb, top);
    block(fixed, finish.doorFrame, 0, high + jamb / 2, 0, width + jamb, jamb, depth + .011);
    for (const side of [-1, 1]) block(fixed, finish.doorFrame, side * width / 2, high / 2, 0,
      jamb, high, depth + .011);
    batch(fixed);
    // The same leaf model, narrow vision glass, guards and hardware as 1–3F.
    const leaves = buildDoorLeaves(node, item, { kind: 'passage', body: finish.fireDoorLeaf, vision: [.16, .54] },
      { depth, frame: finish.doorFrame, high, jambFace: jamb, outward: 1, side: [-1, 1], sliding: false, width });
    for (const { pivot, ...data } of leaves) { pivot.userData.accessLeaf = data; batch(pivot); }
    node.traverse(mesh => { if (mesh.isMesh) mesh.userData.keepSeparate = true; });
    return node;
  });
}

export function transportDoor(parent, world, item) {
  const { a, b, normal, name, locked } = item, edge = span(a, b), width = edge.length;
  const high = doorLeafHeight(item, width), depth = item.depth || .18;
  const top = world.floor.id === 16 || world.floor.id === 4 && item.area === 'LT3' ? STOREY - .29 : STOREY;
  const door = passageModel(item, width, high, top);
  door.name = `${floorLabel(world.floor.id)} · ${name}${locked ? '（锁定）' : ''}`;
  door.position.set(edge.x, 0, edge.z); door.rotation.y = edge.yaw;
  door.userData.transportDoor = { id: item.id, area: item.area, locked };
  parent.add(door);
  for (const side of [-1, 1]) world.collision.add([rectangle(edge.x + edge.dx * side * width / 2,
    edge.z + edge.dz * side * width / 2, DOOR_FRAME_FACE, depth, edge.yaw)]);
  if (!locked) {
    const leaves = door.children.filter(child => child.userData.accessLeaf)
      .map(pivot => ({ pivot, ...pivot.userData.accessLeaf }));
    const motion = createDoorMotion({ edge, width, sliding: false, leaves, swing: item.swing,
      collision: world.collision, label: `${name} · 开门` });
    registerDoorCollision({ collision: world.collision, edge, width, depth, door: motion });
    world.doors.push(motion);
    return door;
  }
  const side = Math.sign(-edge.dz * normal[0] + edge.dx * normal[1]);
  sign(door, 0, .60, side * .039, side < 0 ? Math.PI : 0, Math.min(.92, width - .12), .30,
    '区域暂未开放', '出口门已锁定 · 请返回', { kind: 'room', theme: 'staff' });
  const message = `${floorLabel(world.floor.id)} 区域暂未开放，出口门已锁定。可乘电梯或沿楼梯返回开放楼层。`;
  world.exhibits.push({ type: 'lockedDoor', x: edge.x, z: edge.z, range: 1.65,
    label: '出口门已锁定 · 区域暂未开放', message,
    canReach: p => (p.x - edge.x) * normal[0] + (p.z - edge.z) * normal[1] > 0 });
  world.collision.add([rectangle(edge.x, edge.z, width, .10, edge.yaw)]);
  door.userData.lockedAccess = { floor: world.floor.id, name, a, b, normal };
  return door;
}

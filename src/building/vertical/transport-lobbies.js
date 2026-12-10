import * as THREE from 'three';
import { prism, onSpan } from '../../render/geometry/mesh-primitives.js';
import { MAT } from '../../render/materials/palette.js';
import { span } from '../../scene/spatial/polygons.js';
import { STOREY } from '../../data/floor-levels.js';
import { lockedAccessDoor } from '../openings/locked-access-door.js';
import { buildCeilingTray } from '../ceilings/assemble.js';

export function buildTransportLobbies(world) {
  const { access, ceiling } = world.floor;
  const group = new THREE.Group(); group.name = '开放电梯厅与封闭区域出口';
  world.group.add(group);
  for (const poly of access.walls) prism(group, poly, 0, STOREY - .29, MAT.wall);
  for (const door of access.doors.filter(door => door.lobby)) {
    onSpan(group, MAT.wall, span(door.a, door.b), 2.15, STOREY - .29, .14);
    lockedAccessDoor(group, world, door);
  }
  for (const lobby of access.lobbies) {
    const [x, z, X, Z] = lobby.bounds, cx = (x + X) / 2, cz = (z + Z) / 2;
    prism(group, lobby.polygon, -.012, .006, MAT.stone);
    buildCeilingTray(world.overhead, lobby.polygon, ceiling, ceiling + .14, MAT.ceiling,
      [['panel', cx, cz, .60, 1.20]], [cx - .30, cz - .60, .60]);
    world.lights.push([cx, ceiling - .16, cz]);
  }
  return group;
}

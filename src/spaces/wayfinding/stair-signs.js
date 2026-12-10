import * as THREE from 'three';
import plans from '../../data/generated/plan-data.json';
import stairs from '../../data/config/stairs.json';
import ward from '../../data/generated/ward-structure.json';
import { floorElevation } from '../../data/floor-levels.js';
import { stairEnclosure } from '../../building/vertical/stair-enclosure.js';
import { DOOR_FRAME_FACE, doorLeafHeight } from '../../building/openings/door-specs.js';
import { span } from '../../scene/spatial/polygons.js';
import { FLOOR_MARKER_DIAMETER, floorMarker } from '../../models/signage/floor-marker.js';
import { stairDirection } from '../../models/signage/stair-direction.js';

export function stairDoors(stair, floor) {
  // LT1's actual FMZ1423 exit is in the western approach, outside the
  // conservative flight enclosure. Include it before choosing a wall fallback.
  const [a, b, c, d] = stair.exitBounds || [stair.bounds[0] - .36, stair.bounds[1] - .20,
    stair.start, stair.bounds[3] + .20];
  return floor.doors.filter(door => {
    const edge = span(door.a, door.b);
    return door.type === 'fire' && edge.x > a && edge.x < c && edge.z > b && edge.z < d;
  });
}

export function buildStairSigns(parent, frames = []) {
  const group = new THREE.Group(); group.name = '楼梯间 · 楼层与半层导视'; parent.add(group);
  for (const stair of stairs) {
    const top = ward.towerStairs.includes(stair.id) ? 16 : 4;
    for (let floor = stair.firstFloor ?? 0; floor <= top; floor++) {
      const ring = stairEnclosure(stair, floor), y = floorElevation(floor);
      const plan = floor >= 1 && floor <= 3 ? plans.floors[floor - 1] : frames.find(world => world.floor.id === floor)?.floor;
      const doors = plan ? stairDoors(stair, plan) : [];
      const markers = doors.length ? doors.map(door => {
        const edge = span(door.a, door.b), nx = -edge.dz, nz = edge.dx;
        const inside = (stair.start - .4 - edge.x) * nx + ((ring[0][1] + ring.at(-1)[1]) / 2 - edge.z) * nz;
        const side = Math.sign(inside), offset = (door.depth || .18) / 2 + .016;
        // Keep the lower rim close to the finished frame so the entire disc
        // still fits under the suspended ceiling in the exit approach.
        const head = doorLeafHeight(door, edge.length) + DOOR_FRAME_FACE;
        const height = head + .075 + FLOOR_MARKER_DIAMETER / 2;
        return { x: edge.x + nx * side * offset, z: edge.z + nz * side * offset,
          yaw: edge.yaw + (side < 0 ? Math.PI : 0), height,
          door: [edge.x, edge.z] };
      }) : floor >= 1 && floor <= 3
        ? [{ x: (ring[0][0] + stair.start) / 2, z: ring[0][1] + .025, yaw: 0, height: 2.77 }]
        : [{ x: ring[0][0] + .025, z: (ring[0][1] + ring.at(-1)[1]) / 2, yaw: Math.PI / 2, height: 2.77 }];
      for (const pose of markers) {
        const marker = floorMarker(floor);
        marker.position.set(pose.x, y + pose.height, pose.z); marker.rotation.y = pose.yaw;
        Object.assign(marker.userData.floorMarker, { stair: stair.id, door: pose.door });
        group.add(marker);
      }
      if (floor === top) continue;
      // Use a straight east-facing CAD wall, preserving LT1's chamfer and
      // LT2's column recess. The sign faces both arriving flights from here.
      const edge = ring.map((a, i) => span(a, ring[(i + 1) % ring.length]))
        .filter(edge => Math.abs(edge.dx) < .01 && edge.dz > 0)
        .sort((a, b) => b.length - a.length)[0];
      const direction = stairDirection(floor, floor + 1);
      direction.position.set(edge.x - .025, y + 2.25 + 1.55, edge.z);
      direction.rotation.y = -Math.PI / 2;
      direction.userData.stairDirection.stair = stair.id;
      group.add(direction);
    }
  }
  return group;
}

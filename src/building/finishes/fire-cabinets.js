import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { fireCabinet } from '../../models/fixtures/fire-cabinet.js';
import { fireCabinetMounts } from './wall-fixture-mounts.js';
import { onObject } from '../../scene/placement/mount-object.js';

export function buildFireCabinetRecesses(group, floor) {
  return fireCabinetMounts(floor).map(({ id, x, z, yaw, width, y, height, depth }) => {
    const recess = new THREE.Group();
    recess.name = `${id} · 消火栓柜墙槽`;
    const reveal = .005, back = -depth - .005, front = -.001;
    const middle = (back + front) / 2, length = front - back;
    // Finish the alcove in the floor shell so it remains closed while its
    // detailed cabinet is streamed in. The wall footprint remains solid.
    block(recess, MAT.wall, 0, y, back - reveal / 2, width + 2 * reveal, height + 2 * reveal, reveal);
    for (const side of [-1, 1]) {
      block(recess, MAT.wall, side * (width + reveal) / 2, y, middle, reveal, height, length);
      block(recess, MAT.wall, 0, y + side * (height + reveal) / 2, middle, width, reveal, length);
    }
    onObject(group, recess, x, 0, z, yaw);
    return { x, z, faceYaw: yaw, width, low: y - height / 2, high: y + height / 2 };
  });
}

export function furnishFireCabinets(rig, floor) {
  for (const { id, x, z, yaw, width, evidence, template, sourceFloor } of fireCabinetMounts(floor)) {
    rig.defer('消火栓', [x - 1, z - 1, x + 1, z + 1], rig => {
      const cabinet = fireCabinet(width);
      cabinet.userData.fireSafety = { id, evidence, template, sourceFloor };
      return onObject(rig.group, cabinet, x, 0, z, yaw);
    });
  }
}

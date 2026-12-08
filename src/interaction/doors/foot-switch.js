import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { finish } from '../../render/materials/finishes.js';
import { sign } from '../../models/signage/framed-sign.js';
import { block } from '../../render/geometry/mesh-primitives.js';

export function footSwitch(group, recess, door) {
  const root = new THREE.Group();
  root.name = `${recess.item.room} · 墙脚方形脚踏槽`;
  root.position.set(recess.x, (recess.low + recess.high) / 2, recess.z);
  root.rotation.y = recess.yaw;
  root.userData.footSwitch = { width: recess.width, depth: recess.depth, side: recess.side };
  const size = recess.width;
  block(root, MAT.plasticDark, 0, 0, -recess.depth - .004, size, size, .008);
  for (const side of [-1, 1]) {
    block(root, MAT.steel, side * (size + .014) / 2, 0, -.026, .014, size + .028, .078);
    block(root, MAT.steel, 0, side * (size + .014) / 2, -.026, size, .014, .078);
    block(root, finish.doorFrame, side * (size + .024) / 2, 0, .006, .024, size + .048, .012);
    block(root, finish.doorFrame, 0, side * (size + .024) / 2, .006, size, .024, .012);
  }
  const pedal = block(root, MAT.steel, 0, -.083, -.027, .20, .019, .072);
  pedal.name = '脚踏压板';
  pedal.userData.keepSeparate = true;
  pedal.rotation.x = -.16;
  block(root, finish.exit, 0, .112, -.006, .084, .009, .009);
  sign(root, 0, .218, .013, 0, .30, .10, '脚踩开门', '', { theme: 'light', kind: 'room' });
  group.add(root);
  const nx = Math.sin(recess.yaw), nz = Math.cos(recess.yaw);
  return {
    type: 'footSwitch', x: recess.x + nx * .045, z: recess.z + nz * .045,
    targetHeight: root.position.y, range: 1.05, label: `${recess.item.room} · 脚踩开门`, door, root, pressed: 0,
    activate() { this.pressed = .32; door.activate(); },
    canReach(pos) {
      if ((pos.x - recess.x) * nx + (pos.z - recess.z) * nz < .02) return false;
      for (const t of [.25, .5, .75, .93]) {
        if (!door.collision.clear(THREE.MathUtils.lerp(pos.x, this.x, t),
          THREE.MathUtils.lerp(pos.z, this.z, t), .025, false, root.position.y)) return false;
      }
      return true;
    },
    update(dt, pos) {
      if (pos) {
        const dx = pos.x - recess.x, dz = pos.z - recess.z;
        const across = dx * nx + dz * nz, along = dx * nz - dz * nx;
        if (across > .20 && across < .48 && Math.abs(along) < .21 && this.canReach(pos)) this.activate();
      }
      this.pressed = Math.max(0, this.pressed - dt);
      pedal.rotation.x = this.pressed ? .06 : -.16;
    },
  };
}

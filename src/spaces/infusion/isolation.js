import { infusionChair } from '../../models/furniture/seating/infusion-chair.js';
import { ivPole } from '../../models/equipment/medical/infusion/iv-pole.js';
import { E } from '../../scene/spatial/headings.js';
import { clinicalCollision } from '../../scene/spatial/mesh-collision.js';

export function furnishInfusionIsolation(rig) {
  rig.defer('成人隔离 · 病床与设备带', [28.05, 8.59, 31.11, 14.40], room => {
    // 建筑15: three beds against the east wall. The outer beds move 6 cm
    // inward to clear the north return and the south door swing.
    for (const z of [9.94, 11.48, 13.02]) {
      if (!room.bed(29.98, z, E, { headwallZone: '成人隔离' }))
        throw new Error('成人隔离病床缺少原位净空：' + z);
    }
  });

  rig.defer('儿童隔离 · 输液座椅', [13.17, 8.10, 17.13, 10.48], room => {
    // 建筑15 shows two 1.70 m seating runs opposite each other, east of
    // the doors. Compact seats with attached poles preserve the centre aisle.
    for (const [z, yaw] of [[8.52, 0], [10.06, Math.PI]]) {
      for (const [i, x] of [15.79, 16.60].entries()) {
        const chair = infusionChair({ pediatric: true, warm: i === 1 });
        chair.name = '儿童隔离 · 低位输液座椅';
        chair.userData.infusionSeat = { pediatric: true, isolation: true };
        const pole = ivPole({ pediatric: true, mounted: true });
        pole.position.set(.23, 0, -.19);
        chair.add(pole);
        chair.scale.z = .64;
        if (!room.place(chair, x, z, yaw, [.66, .62])) throw new Error(`儿童隔离座椅侵入房间净空：${x}, ${z}`);
        clinicalCollision(room.collision, chair);
      }
    }
  });
}

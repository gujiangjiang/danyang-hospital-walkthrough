import { clinicalCollision } from '../../scene/spatial/mesh-collision.js';
import { finishEquipment } from '../../render/geometry/finish-model.js';
import { infusionChair } from '../../models/furniture/seating/infusion-chair.js';
import { ivPole } from '../../models/equipment/medical/infusion/iv-pole.js';

export function furnishInfusion(rig, floor) {
  if (floor.id !== 2) return;
  const install = (r, chair, x, z, yaw, size) => {
    if (!r.place(chair, x, z, yaw, size)) return false;
    clinicalCollision(r.collision, chair);
    return true;
  };
  // Keep the CAD seating zone and central aisle, with six rows separated
  // enough for the complete chair and a continuous walking route to each seat.
  for (const z of [17.10, 19.01, 20.92, 22.83, 24.74, 26.65]) {
    for (const x of [22.12, 22.91, 23.70, 24.49, 26.20, 26.99, 27.78, 28.57]) {
      rig.defer('成人输液座椅', [x - 1, z - 1, x + 1, z + 1], rig => {
      const chair = infusionChair();
      const pole = ivPole({ mounted: true });
      pole.position.set(.19, 0, -.43); chair.add(pole);
      chair.name = '成人输液 · 软包座椅与背置四钩架';
      chair.userData.infusionSeat = { pediatric: false, sourceRow: z };
      finishEquipment(chair);
      // The south row faces the shared row aisle; facing the partition left
      // no space to approach its seats from the front.
      install(rig, chair, x + (z > 26 ? .10 : 0), z, z > 26 ? Math.PI : 0, [.74, .86]);
      });
    }
  }
  for (const z of [8.92, 12.11]) {
    // The north row starts east of the CAD return at x=20.53. The former
    // x=20.45 chair crossed that return and was rejected by placement.
    // Leave a clear north-south aisle between the east-facing footrests
    // and the nebulizer stools that sit just beyond the last seats.
    const xs = z < 10 ? [21.05, 22.75, 24.56, 26.48] : [15.50, 17.50, 19.58, 21.64, 23.28, 24.94];
    for (const [i, x] of xs.entries()) {
      rig.defer('儿童输液座椅与输液架', [x - 1, z - 1, x + 1, z + 2], rig => {
      const chair = infusionChair({ pediatric: true, warm: i % 2 === 1 });
      chair.userData.infusionSeat = { pediatric: true, sourceRow: z };
      chair.name = '儿童输液 · 低坐面圆角扶手椅';
      if (!install(rig, chair, x, z, Math.PI / 2, [.66, 1.04])) return;
      const pole = ivPole({ pediatric: true });
      pole.name = '儿童输液 · 五轮底座与四钩输液架';
      install(rig, pole, x - .05, z + .73, 0, [.59, .59]);
      });
    }
  }
  rig.exhibit('输液座椅与输液架', '二层 / 输液护理',
    '成人软包高靠背和承托扶手，配背置可调四钩架；儿童区设低坐面、脚踏和柔和彩色座椅，配较低的五轮四钩架。', 25.38, 19.00);
}

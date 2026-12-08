import { instrumentWorkCabinet } from '../../models/furniture/storage/instrument-work-cabinet.js';
import { examBed } from '../../models/equipment/medical/beds/exam-bed.js';
import { supplyTrolley } from '../../models/equipment/medical/carts/supply-trolley.js';
import { curtainTrack } from '../../models/fixtures/privacy-curtain-track.js';
import { TURN } from '../../scene/spatial/headings.js';
import { onObject } from '../../scene/placement/mount-object.js';
import { registerCurtainControl } from '../../interaction/actions/curtain-control.js';

export function furnishDebridement(rig, floor, put) {
  // 建筑14：保留与创伤科之间的原门洞；横向摆床，床尾不再伸入南侧入口。
  const bed = examBed();
  bed.name = '清创室 · 诊疗床';
  put(bed, [[-1.12, .34], [-.92, .34]], [.72, 1.92], TURN);
  // 把清创物品车放到床尾外侧，和床、门洞及柜门开启面错开。
  const trolley = supplyTrolley();
  trolley.name = '清创室 · 清创小推车';
  put(trolley, [[.75, -.45], [.92, -.32], [.55, -.65]], [.72, .54], 0);

  // 建筑14：南侧 x=.5–2.2 的连续实墙无窗；背板距墙约
  // 20 mm，朝向诊疗床。西侧为外窗，禁止用高柜遮挡。
  const cabinet = instrumentWorkCabinet();
  cabinet.name = '清创室 · 玻璃器械操作柜';
  put(cabinet, [[-2.27, 1.555]], [1.64, .66], Math.PI);

  // 帘轨沿横向诊疗床的长边布置，帘子收在墙侧，床旁仍保留
  // 推车和医护人员的操作宽度。
  const curtain = onObject(rig.group, curtainTrack(1.95, {
    y: floor.ceiling - .12, retracted: .58, bottom: .12,
  }), 2.50, 0, 30.55, 0);
  registerCurtainControl(rig, floor, curtain);
}

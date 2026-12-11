import { instrumentWorkCabinet } from '../../models/furniture/storage/instrument-work-cabinet.js';
import { segmentedOperatingTable } from '../../models/equipment/medical/surgery/operating-table.js';
import { surgicalLightRig } from '../../models/equipment/medical/surgery/surgical-light.js';
import { debridementCart, DEBRIDEMENT_CART_SIZE } from '../../models/equipment/medical/carts/debridement-cart.js';
import { curtainTrack } from '../../models/fixtures/privacy-curtain-track.js';
import { TURN } from '../../scene/spatial/headings.js';
import { onObject } from '../../scene/placement/mount-object.js';
import { registerCurtainControl } from '../../interaction/actions/curtain-control.js';

export function furnishDebridement(rig, floor, put) {
  // 建筑14：保留与创伤科之间的原门洞；横向摆床，床尾不再伸入南侧入口。
  const bed = segmentedOperatingTable({ sideBoards: false });
  bed.name = '清创室 · 手术床';
  bed.scale.x = .86; // 窄床体为南侧器械柜与诊桌之间保留通路。
  if (!rig.place(bed, 2.50, 31.035, TURN, [.78, 2.16])) throw new Error('清创室手术床占地受阻');

  // 顶座在西侧灯板与中列风口之间，短臂向床面伸出，避开北侧围帘轨。
  const light = surgicalLightRig(floor.ceiling, { singleHead: true });
  light.name = '清创室 · 单头无影灯';
  rig.place(light, 2.445, 31.80);

  // 清创器械车停在床尾外侧；外廓包含侧推手、锐器盒和带刹脚轮。
  const trolley = debridementCart();
  trolley.name = '清创室 · 清创器械车';
  if (!put(trolley, [[.75, -.45], [.92, -.32], [.55, -.65]], DEBRIDEMENT_CART_SIZE, 0))
    throw new Error('清创室器械车占地受阻');

  // 建筑14：南侧 x=.5–2.2 的连续实墙无窗；背板距墙约
  // 20 mm，朝向手术床。西侧为外窗，禁止用高柜遮挡。
  const cabinet = instrumentWorkCabinet();
  cabinet.name = '清创室 · 玻璃器械操作柜';
  put(cabinet, [[-2.27, 1.555]], [1.64, .66], Math.PI);

  // 帘轨沿手术床长边布置，帘子收在墙侧，床旁仍保留
  // 推车和医护人员的操作宽度。
  const curtain = onObject(rig.group, curtainTrack(1.95, {
    y: floor.ceiling - .12, retracted: .58, bottom: .12,
  }), 2.50, 0, 30.55, 0);
  registerCurtainControl(rig, floor, curtain);
}

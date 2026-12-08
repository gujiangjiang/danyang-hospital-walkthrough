import { wheelchair } from '../../models/equipment/medical/mobility/wheelchair.js';
import { medCart } from '../../models/equipment/medical/carts/medical-cart.js';
import { linenTrolley } from '../../models/furniture/trolleys/linen-trolley.js';
import { E, TURN, W } from '../../scene/spatial/headings.js';
import { posterBank } from '../wayfinding/poster-bank.js';

export function furnishWardCommonAreas(rig, { fixed, bed }) {
  const { exhibit, signs } = rig;
  bed(33.64, 2.35, E, { icu: true, resusNumber: 1 });
  // 建筑16: the diagonal resuscitation bed's pillow is at the SE wall.
  bed(14.51, 17.02, 5 * Math.PI / 4, { icu: true, resusNumber: 2 });
  for (const [i, z] of [16.62, 20.22, 24.74, 27.55, 31.10, 33.91, 37.20].entries())
    rig.defer('EICU重症床与吊梁', [-3, z - 2, 2, z + 2], r => { r.intensiveBedNumber = i + 1; r.bed(-.53, z, W, { icu: true }); });
  fixed(linenTrolley, 8.87, 6.45, 0, [.56, .71]);
  fixed(medCart, 4.52, 27.95, TURN, [.59, .55]);
  fixed(wheelchair, 42.88, 14.99, TURN, [.68, .83]);
  posterBank(signs, 37.0, 14.16, 0, ['病区探视', '安静护理']);
  exhibit('EICU 床旁设备', '三层 / 急诊重症监护', '可查看重症监护床、桥式吊梁上的呼吸机和监护屏、床旁隐私围帘与护士站。图纸护理单元标注 55 床，其中 EICU 7 床。', .73, 24.45);
}

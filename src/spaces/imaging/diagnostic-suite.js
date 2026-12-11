import { MAT } from '../../render/materials/palette.js';
import { desk as deskModel } from '../../models/furniture/desks/office-desk.js';
import { computer as computerModel } from '../../models/equipment/office/computer.js';
import { officeChair } from '../../models/furniture/seating/office-chair.js';
import { treatmentCart, TREATMENT_CART_SIZE } from '../../models/equipment/medical/carts/treatment-cart.js';
import { furnishCt } from './ct/assemble.js';
import { contrastConsole } from '../../models/equipment/medical/imaging/contrast-injector.js';
import { furnishRadiography } from './dr/assemble.js';
import { placePhone, placePrinter } from '../../scene/placement/office-devices.js';
import { onObject } from '../../scene/placement/mount-object.js';
import { TURN } from '../../scene/spatial/headings.js';

function imagingWorkstation(modality, width = 1.30) {
  const g = deskModel({ w: width, d: .64, h: .75, mat: MAT.laminate });
  g.name = modality ? `${modality} 控制台` : '影像报告工位';
  const computer = computerModel({ scale: .94, modality });
  if (!modality) computer.name = '影像报告电脑';
  onObject(g, computer, 0, .75, -.07);
  if (modality === 'CT') onObject(g, contrastConsole(), -.445, .75, -.075);
  if (!modality) placePrinter(g, 'ct-dr-window-report', -.60, .7525, 0, TURN, .90, 'opposite-end');
  if (!modality) placePhone(g, 'ct-dr-window-report', .65, .7525, .04);
  return g;
}

export function furnishImagingSuite(rig, floor, { fixed, place }) {
  const { exhibit } = rig;
  rig.defer('CT 检查室设备', [20.33, .76, 28.00, 5.55], r => furnishCt(r, floor));
  rig.defer('DR 检查室设备', [31.44, .76, 38.26, 5.55], r => furnishRadiography(r, floor));
  // 建筑14 FHC1512：台面长边平行于两侧观察窗，显示器背面朝玻璃，
  // 座椅在控制室内侧面向屏幕及机房；外窗边另设独立报告工位。
  // Apply one shared yaw to each desk/computer; chairs have separate collisions.
  for (const [modality, x, z, yaw, width] of [
    ['CT', 28.60, 3.49, TURN, 1.30],
    ['DR', 30.93, 2.87, -TURN, 1.30],
    ['', 29.42, 1.00, 0, 1.65],
  ]) {
    fixed(() => imagingWorkstation(modality, width), x, z, yaw, [width, .64]);
    fixed(() => { const chair = officeChair(); chair.name = `${modality || '影像报告'} 工位座椅`; return chair; }, x + Math.sin(yaw) * .83, z + Math.cos(yaw) * .83,
      yaw + Math.PI, [.62, .62]);
  }
  place(treatmentCart, 21.25, 1.58, .18, TREATMENT_CART_SIZE);
  exhibit('CT 扫描机', '一层 / 急诊医技', 'SOMATOM Force 机架、78 厘米扫描孔和升降检查床沿原图轴线布置。床侧为吊装双筒造影剂注射器，控制终端设在防护观察窗后的 CT 工位。', 25.70, 3.97);
  exhibit('DR 数字化摄影', '一层 / 急诊医技', '吊轨上的伸缩球管与摄影床对准，床头配置立式平板探测器。房间西北侧停靠一台备用移动 DR。', 35.90, 3.60);
}

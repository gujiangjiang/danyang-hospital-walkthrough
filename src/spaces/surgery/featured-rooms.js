import { furnishDsa } from './dsa/assemble.js';
import { furnishOperatingRoom } from './operating-room/assemble.js';

export function furnishSurgicalShowcase(rig, floor, taskPanels, { bed }) {
  const { exhibit } = rig;
  rig.defer('急诊手术室设备', [0, 23, 6, 32], r => furnishOperatingRoom(r, floor));
  rig.defer('DSA设备', [14, 34, 23, 45], r => furnishDsa(r, floor, taskPanels));
   // The infusion resuscitation room has a 214 mm return at the southeast
   // corner. Swing the beam slightly toward the foot without moving its mount.
   bed(19.94, 28.49, Math.PI, { icu: true, resusNumber: 1, beamForward: .07 });
   exhibit('急诊检验 · 样本工作台', '二层 / 急诊检验', '检验大厅按原图布置生化、免疫、血液分析工作台、冷藏柜和洗手池；采样室一侧保留暂存、灭菌和污物出口。', 39.65, 3.83);
  exhibit('DSA 介入设备', '二层 / 手术与 DSA', '吊装C臂围绕检查床中心布置，球管与平板探测器上下对准；配悬吊影像屏、铅玻璃防护屏、床侧铅帘、高压注射器及麻醉监护与供气吊塔。西侧控制室透过整块防护观察窗监控检查。', 20.05, 41.25);
   exhibit('急诊手术室', '二层 / 急诊手术区', '分段电动手术床、双头LED无影灯、独立屏幕吊臂、麻醉与外科供气吊塔；移动 C 臂沿西墙停靠，床旁保留通路。靠墙设玻璃门储物格、护理电脑和手术中控，配保温柜、呼吸机、麻醉工作台、器械托盘车、抢救车及吸引与止血设备。', 2.8, 28.72);
}

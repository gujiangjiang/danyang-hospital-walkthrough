import { benchRow, benchRowSize } from '../../models/furniture/seating/waiting-bench.js';
import { wallClock } from '../../models/fixtures/wall-clock.js';
import { wheelchair } from '../../models/equipment/medical/mobility/wheelchair.js';
import { selfKiosk } from '../../models/equipment/office/self-service-kiosk.js';
import { plant } from '../../models/fixtures/potted-plant.js';
import { sanitizerStand } from '../../models/fixtures/sanitizer-stand.js';
import { waterDispenser } from '../../models/fixtures/water-dispenser.js';
import { binPair, WASTE_BIN_PAIR_SIZE } from '../../models/fixtures/waste-bin.js';
import { triageCounter } from '../../models/furniture/counters/triage-counter.js';
import { triageBackdrop } from '../../models/fixtures/triage-backdrop.js';
import { TURN } from '../../scene/spatial/headings.js';
import { posterBank } from '../wayfinding/poster-bank.js';
import { rectangle } from '../../scene/spatial/polygons.js';
import { TRIAGE_BACKDROP } from '../../data/triage-curtain-wall.js';

export function furnishEmergencyArrival(rig, floor, { fixed, banner }) {
  const { signs } = rig;
  const triageYaw = -3 * Math.PI / 4;
  fixed(() => triageCounter(floor), 24.41, 41.18, triageYaw, [4.14, .85]);
  rig.defer('分诊背景墙', [23.4, 40.1, 27.4, 44.1], r => {
    const { x: frameX, z: frameZ, yaw } = TRIAGE_BACKDROP;
    const backdrop = triageBackdrop(floor.ceiling);
    r.place(backdrop, frameX, frameZ, yaw, null, false);
    for (const [a, b] of backdrop.userData.backdropPiers) {
      const x = frameX + (a + b) / 2 * Math.cos(yaw);
      const z = frameZ - (a + b) / 2 * Math.sin(yaw);
      const footprint = [rectangle(x, z, b - a, .18, yaw)];
      r.reserve(footprint[0], backdrop.name);
      r.collision.add(footprint);
    }
  });
  // Centre the board on the M2421 entrance axis (x = 17.157), so its
  // complete single-line message is visible immediately after entering.
  signs.hanging(17.157, 37.70, 0, 6.20, '急诊方向指引', '', {
    category: 'direction', kind: 'multiway',
    items: [
      { arrow: 'arrow-left', label: '急诊诊室/医技/药房', arrowFirst: true },
      { arrow: 'arrow-down', label: '挂号收费处' },
      { arrow: 'arrow-turn-up', label: '抢救大厅' },
      { arrow: 'arrow-right', label: '内科住院大楼' },
    ],
    back: { title: '急诊出口', sub: '', kind: 'standard', arrow: 'arrow-up' },
  });
  banner(9.66, 14.96, 0, 3.36, '急诊电梯 · 影像检查', 'JZ1 / JZ2     CT / DR', 'arrow-up', 'x');
  banner(7.45, 10.10, 0, 2.24, '急诊药房 · 取药', 'EMERGENCY PHARMACY', 'arrow-up', 'x');
  banner(34.76, 6.90, TURN, 2.05, 'CT · DR · 控制室', 'DIAGNOSTIC IMAGING', 'arrow-up', 'z',
    { title: '病员电梯 · 住院部', sub: 'INPATIENT / LIFTS', arrow: 'arrow-up' });
  // 建筑14: centre on the 3.802 m open entrance to the lift lobby.
  banner(40.949, 16.65, 0, 3.88, '内科住院部 · 病员电梯', 'INPATIENT ELEVATORS', 'arrow-up', { axis: 'x', x: 40.949, z: 14.4 });
  banner(42.27, 22.38, 0, 3.70, '探视门厅 · 导医', 'INPATIENT RECEPTION', 'arrow-up');
   // 建筑14 FF-活动家具12761–12886: keep all three rows at the
   // drawn south waiting area, clear of the wall and the cashier approach.
   for (const z of [40.41, 41.91, 43.41]) fixed(() => benchRow(2), 11.17, z, Math.PI, benchRowSize(2));
  fixed(selfKiosk, 18.82, 35.95, 0, [.63, .53]);
  fixed(selfKiosk, 19.62, 35.95, 0, [.63, .53]);
  fixed(selfKiosk, 19.58, 43.41, Math.PI, [.61, .55]);
  fixed(selfKiosk, 20.40, 43.41, Math.PI, [.61, .55]);
  fixed(wheelchair, 25.94, 38.9, -1.15, [.68, .87]);
  fixed(plant, 23.9, 43.04, 0, [.48, .53]);
  fixed(() => plant({ seed: 92 }), 9.22, 36.36, 0, [.51, .52]);
  fixed(binPair, 14.37, 43.30, Math.PI, WASTE_BIN_PAIR_SIZE);
  fixed(sanitizerStand, 16.36, 40.65, 0, [.32, .34]);
  for (const x of [35.67, 47.73]) fixed(() => plant({ s: 1.34, seed: Math.round(x * 100) }), x, 29.2, 0, [.65, .63]);
  fixed(wheelchair, 47.9, 24.62, -TURN, [.68, .82]);
  fixed(waterDispenser, 35.10, 23.08, TURN, [.45, .42]);
  signs.mounted(wallClock(), 48.31, 2.54, 25.46, -TURN, .36);
  signs.wall(10.20, 1.88, 35.61, 0, 1.38, 1.45, '急诊就诊指引', '急诊部 · 就诊流程', {
    theme: 'light', kind: 'guide', items: ['预检分诊', '挂号缴费', '诊室就诊', '检查治疗 · 药房取药'],
  });
  // Centre the main board on the usable front wall, between M1823 and
  // the east return; put the workflow on the waiting-side solid wall.
  signs.wall(25.44, 1.88, 35.61, 0, 3.32, 1.60, '丹阳市人民医院急诊科', '1964 年始建 · 1991 年正式设科', {
    theme: 'emergency', kind: 'profile',
    body: '集医疗、教学、科研于一体，提供院内急诊、留观与 EICU 连续救治。',
    centres: ['胸痛中心', '卒中中心', '创伤中心', '危重孕产妇\n救治中心', '危重新生儿\n救治中心'],
    footer: '危重症抢救绿色通道 · 突发公共事件应急医疗救援',
  });
  posterBank(signs, 9.06, 39.9, TURN, ['急诊就诊须知', '胸痛卒中识别', '自助服务']);

  signs.plaqueRow(22.97, 43.63, Math.PI, 2.94, [
    { title: '三级甲等医院', sub: '中华人民共和国卫生部' },
    { title: '南通大学\n附属丹阳医院', sub: '丹阳市人民医院' },
    { title: '江苏大学\n丹阳临床医学院', sub: '丹阳市人民医院' },
  ]);
}

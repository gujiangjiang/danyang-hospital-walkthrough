import * as THREE from 'three';
import { block, pane } from '../../render/geometry/mesh-primitives.js';
import { rectangle, span } from '../../scene/spatial/polygons.js';
import { cylinder, rounded, tube } from '../../render/geometry/component-primitives.js';
import { finishEquipment } from '../../render/geometry/finish-model.js';
import { panelMaterial } from '../../render/screens/equipment-panel.js';
import { screen } from '../../models/displays/equipment-screen.js';
import { canvasTex } from '../../render/materials/canvas-texture.js';
import { MAT } from '../../render/materials/palette.js';
import { finish } from '../../render/materials/finishes.js';
import { sign } from '../../models/signage/framed-sign.js';
import { placePhone } from '../../scene/placement/office-devices.js';
import { analyzer } from '../../models/equipment/medical/lab/analyzer.js';
import { biosafetyCabinet } from '../../models/equipment/medical/lab/biosafety-cabinet.js';
import { handWashBasin } from '../../models/sanitary/hand-wash-basin.js';
import { selfKiosk } from '../../models/equipment/office/self-service-kiosk.js';
import { labBench } from '../../models/equipment/medical/lab/lab-bench.js';
import { sampleTubeRack } from '../../models/equipment/medical/lab/sample-tube-rack.js';
import { benchRow, benchRowSize } from '../../models/furniture/seating/waiting-bench.js';
import { computer } from '../../models/equipment/office/computer.js';
import { officeChair } from '../../models/furniture/seating/office-chair.js';
import { reusableModel } from '../../render/resources.js';
import { SKIRTING_HEIGHT } from '../../data/finish-dimensions.js';

const EAST = Math.PI / 2, WEST = -EAST;
const COUNTER = .80, GLASS_BOTTOM = 1.36, HEAD = 2.36;
const PUBLIC_LEDGE = .27, STAFF_EDGE = -.865;

function queueDisplay(group, number, depth) {
  const texture = canvasTex(480, 192, (c, w, h) => {
    c.fillStyle = '#104359'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1f6177'; c.fillRect(0, 0, w, 46);
    c.fillStyle = '#138078'; c.fillRect(323, 46, 157, h - 46);
    c.fillStyle = '#d3f0ef'; c.font = '500 24px sans-serif'; c.fillText('检验科  ·  采样叫号', 22, 32);
    c.fillStyle = '#fff'; c.font = '700 45px sans-serif'; c.fillText('采血窗口', 21, 111);
    c.font = '500 23px sans-serif'; c.fillText('请留意叫号屏', 24, 154);
    c.font = '700 81px monospace'; c.textAlign = 'center'; c.fillText(number, 402, 143);
  });
  const material = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
  screen(group, 0, 2.63, depth / 2 + .06, .80, .32, material, `${number} · 采样叫号屏`);
}

export function buildSamplingWindow(parent, floor, window, collision) {
  const edge = span(window.a, window.b), width = edge.length, depth = window.depth;
  const number = String(window.number).padStart(2, '0');
  const bay = new THREE.Group();
  bay.name = `检验科 · ${number}号采血窗口`;
  bay.userData.samplingWindow = { number: window.number, counter: COUNTER, glassBottom: GLASS_BOTTOM };
  bay.position.set(edge.x, 0, edge.z);
  bay.rotation.y = edge.yaw; // Local +Z faces the public lobby, local -Z the laboratory.
  parent.add(bay);

  const ceiling = floor.ceiling + .09;
  block(bay, MAT.wall, 0, (HEAD + ceiling) / 2, 0, width, ceiling - HEAD, depth);
  block(bay, finish.panel, 0, (.76 + SKIRTING_HEIGHT) / 2, -.045, width, .76 - SKIRTING_HEIGHT, .218);
  block(bay, finish.skirting, 0, SKIRTING_HEIGHT / 2, -.058, width, SKIRTING_HEIGHT, .194);
  rounded(bay, MAT.corian, 0, COUNTER - .021, (PUBLIC_LEDGE + STAFF_EDGE) / 2,
    width - .006, .043, PUBLIC_LEDGE - STAFF_EDGE, .013);
  // The returns protect the two ends of the transaction opening. The whole
  // centre remains clear from the worktop to the single upper glass panel.
  for (const side of [-1, 1]) {
    const x = side * (width / 2 - .035);
    block(bay, finish.frame, x, (HEAD + COUNTER) / 2, 0, .054, HEAD - COUNTER, .069);
    rounded(bay, finish.ocean, x, 1.025, .14, .059, .45, .32, .018);
  }
  block(bay, finish.teal, 0, .73, .067, width - .038, .044, .024);
  for (const y of [GLASS_BOTTOM + .015, HEAD - .020])
    block(bay, finish.frame, 0, y, 0, width - .065, .032, .061);
  const glass = pane(bay, finish.glass, 0, (GLASS_BOTTOM + .032 + HEAD - .035) / 2, 0,
    width - .123, HEAD - .035 - GLASS_BOTTOM - .032);
  glass.name = `${number} · 单层上部采样玻璃`;
  glass.userData.architecturalGlass = { kind: 'sampling', glassThickness: .012 };
  glass.userData.keepSeparate = true;
  sign(bay, 0, 1.97, .021, 0, .68, .168, '采血窗口', '', { code: number, kind: 'room', theme: 'light' });
  queueDisplay(bay, number, depth);

  const pc = computer({ scale: .73 });
  pc.name = `${number} · 采样工位电脑`;
  pc.position.set(-.30, COUNTER + .001, -.492);
  pc.rotation.y = Math.PI;
  bay.add(pc);
  const rack = sampleTubeRack();
  rack.position.set(.25, COUNTER + .001, -.32);
  bay.add(rack);
  rounded(bay, MAT.plasticGrey, .35, .82, .096, .35, .038, .27, .012);
  rounded(bay, MAT.fabricTeal, .35, .846, .096, .32, .032, .24, .010);
  cylinder(bay, MAT.red, .515, .88, -.59, .066, .16);
  cylinder(bay, MAT.plasticDark, .515, .963, -.59, .066, .022);
  if (window.number === 1) placePhone(bay, 'counter-采样-1', .225, COUNTER + .001, -.67, Math.PI);

  // The sill is an opening for arms and samples. Its solid counter still
  // separates patient and staff circulation at walking height.
  collision.add([rectangle(edge.x - (PUBLIC_LEDGE + STAFF_EDGE) / 2, edge.z,
    width, PUBLIC_LEDGE - STAFF_EDGE, edge.yaw)]);
  finishEquipment(bay);
}

function samplingStool() {
  const stool = new THREE.Group();
  stool.name = '采样 · 圆形采血凳';
  cylinder(stool, MAT.rubber, 0, .011, 0, .18, .022);
  cylinder(stool, MAT.steel, 0, .028, 0, .169, .024);
  cylinder(stool, MAT.chrome, 0, .237, 0, .026, .408);
  cylinder(stool, MAT.fabricTeal, 0, .463, 0, .171, .062);
  return stool;
}

function refrigerator() {
  return reusableModel('lab:refrigerator', () => {
    const fridge = new THREE.Group();
    block(fridge, MAT.plasticDark, 0, .024, -.012, .55, .048, .54);
    rounded(fridge, MAT.plasticWhite, 0, .844, -.014, .61, 1.60, .556, .018);
    rounded(fridge, finish.panel, 0, .84, .266, .56, 1.25, .026, .008);
    rounded(fridge, MAT.plasticWhite, 0, .84, .282, .53, 1.22, .027, .008);
    rounded(fridge, MAT.steel, .222, 1.03, .308, .023, .30, .042, .007);
    screen(fridge, 0, 1.546, .287, .265, .082, panelMaterial('医用冷藏柜', ['样本与试剂']), '冷藏柜 · 显示面板');
    for (const y of [.102, .127, .152, .177]) block(fridge, finish.frame, 0, y, .267, .472, .007, .014);
    return finishEquipment(fridge);
  });
}

function sterilizationBench() {
  const bench = labBench({ w: .76, d: .436, equipped: false });
  bench.name = '检验科 · 灭菌器及落地台柜';
  const unit = new THREE.Group();
  unit.name = '台式灭菌器';
  unit.position.set(0, .925, 0); bench.add(unit);
  rounded(unit, MAT.plasticWhite, 0, .204, -.013, .63, .408, .411, .025);
  cylinder(unit, MAT.plasticDark, -.09, .207, .191, .159, .034, 'z');
  cylinder(unit, MAT.steel, -.09, .207, .214, .143, .030, 'z');
  block(unit, MAT.plasticDark, -.080, .205, .240, .135, .027, .037);
  block(unit, MAT.plasticDark, .193, .270, .198, .106, .055, .013);
  block(unit, MAT.screen, .193, .270, .206, .086, .034, .004);
  for (const x of [.156, .193, .230]) cylinder(unit, finish.teal, x, .202, .201, .009, .008, 'z', 12);
  return finishEquipment(bench);
}

function placeFixture(rig, item, x, z, yaw, size) {
  if (!rig.place(item, x, z, yaw, size)) throw new Error(`检验科陈设与原图净空冲突：${item.name}`);
}

function furnishSamplingLobby(rig, floor) {
  const row = benchRow(2);
  row.name = '采样大厅 · 两组标准三座候诊椅';
  placeFixture(rig, row, 17.42, 2.76, EAST, benchRowSize(2));
  const kiosk = selfKiosk({ area: '采样大厅', services: [['取号', '采样排队'], ['报到', '扫描凭证'],
    ['打印', '检验报告'], ['查询', '办理进度']] });
  // FF-活动家具12642: to the west of the lobby's north exterior window.
  placeFixture(rig, kiosk, 17.54, -.57, EAST, [.56, .51]);
  for (const window of floor.windows.filter(w => w.type === 'sampling')) {
    const { x, z } = span(window.a, window.b);
    placeFixture(rig, samplingStool(), x - .53, z, 0, [.36, .36]);
    const chair = officeChair({ color: MAT.fabricTeal });
    chair.name = `采样 · 医护工位椅 ${window.number}`;
    placeFixture(rig, chair, x + 1.20, z, WEST, [.64, .64]);
  }
}

function furnishSampleSupport(rig) {
  // 建筑15 0 6977–6982/10089–10094: closed holding unit by the waste exit.
  const storage = new THREE.Group();
  storage.name = '暂存间 · 带门暂存柜';
  block(storage, MAT.steel, 0, .48, -.010, .50, .96, .43);
  rounded(storage, finish.fixture, 0, .50, .206, .444, .88, .033, .009);
  rounded(storage, MAT.steel, .16, .67, .239, .025, .15, .040, .008);
  sign(storage, 0, .78, .233, 0, .24, .095, '暂存', '', { kind: 'room', theme: 'clinical' });
  placeFixture(rig, finishEquipment(storage), 20.39, 4.412, EAST, [.50, .50]);

  // 建筑15 0 10096–10121 and FF-活动家具10083–10085: sink and sterilizer
  // on the south wall, beyond the two swing doors on the east and west.
  const basin = handWashBasin();
  basin.name = '检验科 · 配套间洗手池';
  basin.userData.fixtureMount = 'wall';
  placeFixture(rig, basin, 22.41, 5.378, Math.PI, [.56, .455]);
  placeFixture(rig, sterilizationBench(), 23.40, 5.357, Math.PI, [.76, .47]);
}

function coldBank(rig, positions, yaw, first) {
  for (const [index, [x, z]] of positions.entries()) {
    const fridge = refrigerator();
    fridge.name = `检验科 · 医用冷藏柜 ${first + index}`;
    fridge.userData.laboratoryFridge = true;
    placeFixture(rig, fridge, x, z, yaw, [.61, .635]);
  }
}

function workBench(rig, title, left, right, z, depth, yaw, equipped = true) {
  const width = right - left;
  const bench = labBench({ w: width, d: depth, equipped });
  bench.name = `检验科 · ${title}工作台`;
  sign(bench, 0, .70, depth / 2 + .008, 0, Math.min(width - .06, .98), .15,
    title, '', { kind: 'room', theme: 'clinical' });
  placeFixture(rig, bench, (left + right) / 2, z, yaw, [width, depth]);
}

function instrument(rig, title, x, z) {
  const unit = analyzer({ h: 1.24 });
  unit.name = `检验科 · ${title}`;
  sign(unit, 0, .41, .319, 0, .64, .16, title, '', { kind: 'room', theme: 'light' });
  placeFixture(rig, unit, x, z, 0, [.91, .67]);
}

function microscope(bench, x) {
  const unit = new THREE.Group();
  unit.name = '镜检 · 双目显微镜';
  unit.position.set(x, .925, .06);
  bench.add(unit);
  rounded(unit, MAT.plasticWhite, 0, .036, 0, .205, .072, .264, .019);
  rounded(unit, MAT.plasticWhite, 0, .185, -.072, .101, .260, .095, .027);
  rounded(unit, MAT.plasticDark, 0, .143, .036, .168, .026, .141, .008);
  rounded(unit, MAT.plasticWhite, 0, .317, .001, .12, .071, .175, .019);
  for (const x of [-.029, .029]) {
    cylinder(unit, MAT.steel, x * .52, .251, .037, .018, .065);
    const eye = cylinder(unit, MAT.plasticDark, x, .365, .072, .024, .085);
    eye.rotation.x = .62;
  }
  cylinder(unit, MAT.plasticDark, 0, .182, -.067, .029, .14, 'x');
}

function safetyFixtures(rig) {
  const cabinet = biosafetyCabinet();
  cabinet.name = '检验科 · 生物安全柜';
  sign(cabinet, 0, 1.88, .385, 0, .74, .145, '生物安全柜', '', { kind: 'room', theme: 'clinical' });
  placeFixture(rig, cabinet, 52.317, 1.85, WEST, [1.12, .80]);

  const eyewash = new THREE.Group();
  eyewash.name = '检验科 · 洗眼与紧急喷淋装置';
  cylinder(eyewash, MAT.steel, 0, .025, -.12, .12, .05);
  cylinder(eyewash, MAT.steel, 0, 1.08, -.12, .024, 2.16);
  tube(eyewash, [[0, 2.10, -.12], [0, 2.21, -.12], [0, 2.24, .018], [0, 2.23, .15]], .024, MAT.steel);
  cylinder(eyewash, finish.teal, 0, 2.20, .15, .088, .046);
  block(eyewash, MAT.steel, 0, .91, -.064, .075, .036, .123);
  cylinder(eyewash, MAT.steel, 0, .94, .036, .134, .051);
  for (const x of [-.050, .050]) cylinder(eyewash, finish.teal, x, .990, .038, .021, .06);
  placeFixture(rig, finishEquipment(eyewash), 37.48, 5.32, Math.PI, [.30, .49]);
}

export function furnishLaboratory(rig, floor) {
  if (floor.id !== 2) return;
  rig.defer('采样大厅与采血工位', [16.90, -1.08, 21.68, 4.51], r => furnishSamplingLobby(r, floor));
  rig.defer('检验暂存与灭菌', [20.10, 4.10, 24, 5.61], furnishSampleSupport);

  // 建筑15 FF-活动家具10827–10902, 10437–10662: 2+2 by the sampling
  // partition and 7+5 on the south side, each with a free front approach.
  rig.defer('采样隔墙冷藏', [24.05, -1.06, 24.80, 4.04], r =>
    coldBank(r, [-.58, .12, 2.875, 3.575].map(z => [24.40, z]), EAST, 1));
  for (const [start, count, first] of [[39.457, 7, 5], [48.594, 5, 12]]) {
    const positions = Array.from({ length: count }, (_, i) => [start + i * .699, 5.273]);
    rig.defer('检验大厅冷藏', [start - .31, 4.92, positions.at(-1)[0] + .31, 5.61], r =>
      coldBank(r, positions, Math.PI, first));
  }

  // 建筑15 annotated analysis islands and south bench. Fit modules between
  // the original columns and door approaches, within the dashed CAD bands.
  rig.defer('检验大厅西侧分析区', [27.9, .47, 38.7, 3.28], r => {
    workBench(r, '生化分析', 28.00, 31.02, .99, .86, 0);
    workBench(r, '生化分析', 31.11, 34.20, .99, .86, 0);
    workBench(r, '免疫分析', 34.98, 38.02, .99, .86, 0);
    instrument(r, '血液分析仪', 27.95, 2.73);
    workBench(r, '血球流水线', 28.51, 32.31, 2.73, .84, 0);
    workBench(r, '纯水与备样', 32.42, 36.38, 2.73, .84, 0, false);
  });
  rig.defer('检验大厅东侧分析区', [40.64, .47, 50.33, 3.28], r => {
    instrument(r, '落地分析仪', 41.22, 1.02);
    workBench(r, '凝血分析', 41.82, 45.20, 1.02, .86, 0);
    workBench(r, '血细胞分析', 46.00, 50.22, 1.02, .86, 0);
    workBench(r, '检验辅助', 40.72, 44.25, 2.73, .84, 0);
    const bench = labBench({ w: 4.51, d: .84, equipped: false });
    bench.name = '检验科 · 镜检工作台';
    for (const x of [-1.27, 0, 1.27]) microscope(bench, x);
    sign(bench, 0, .70, .428, 0, .78, .15, '镜检', '', { kind: 'room', theme: 'clinical' });
    placeFixture(r, finishEquipment(bench), 46.605, 2.73, 0, [4.51, .84]);
  });
  rig.defer('检验大厅南侧工作台', [28.07, 4.72, 37.86, 5.60], r => {
    workBench(r, '血气与快速检测', 28.14, 33.94, 5.231, .68, Math.PI);
    workBench(r, '常规检验', 35.01, 37.00, 5.231, .68, Math.PI);
  });
  rig.defer('检验安全设施', [37.32, 1.24, 52.74, 5.57], safetyFixtures);
}

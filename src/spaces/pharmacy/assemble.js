import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { finish } from '../../render/materials/finishes.js';
import { sign } from '../../models/signage/framed-sign.js';
import { block, pane } from '../../render/geometry/mesh-primitives.js';
import { rectangle, span } from '../../scene/spatial/polygons.js';
import { computer } from '../../models/equipment/office/computer.js';
import { desk } from '../../models/furniture/desks/office-desk.js';
import { officeChair } from '../../models/furniture/seating/office-chair.js';
import { roomHeaderPlaque } from '../../models/signage/room-wall-plaque.js';
import { roomSideSign } from '../../models/signage/room-side-sign.js';
import { SKIRTING_HEIGHT } from '../../data/finish-dimensions.js';

const TURN = Math.PI / 2;
const COUNTER = .86;
const GLASS_BOTTOM = 1.30;
const HEAD = 2.30;

// Heights and fittings are a preview; every plan opening and both desk
// footprints come from 建筑14, recorded by extract_plans.py on the window.
export function buildPharmacyWindow(group, floor, window, collision) {
  const edge = span(window.a, window.b);
  const g = new THREE.Group();
  g.name = '急诊药房 · 半幅玻璃发药窗口';
  g.position.set(edge.x, 0, edge.z);
  g.rotation.y = TURN; // Glass faces the patient corridor to the east.
  g.userData.pharmacyWindow = {
    width: edge.length, counter: COUNTER, glassBottom: GLASS_BOTTOM, head: HEAD,
    desks: window.worktops, a: window.a, b: window.b,
  };
  group.add(g);
  const width = edge.length, depth = window.depth;
  const panelTop = COUNTER - .045;
  block(g, finish.panel, 0, (panelTop + SKIRTING_HEIGHT) / 2, 0, width, panelTop - SKIRTING_HEIGHT, depth);
  block(g, finish.skirting, 0, SKIRTING_HEIGHT / 2, 0, width, SKIRTING_HEIGHT, depth);
  block(g, finish.skirting, 0, SKIRTING_HEIGHT / 2, depth / 2 + .006, width, SKIRTING_HEIGHT, .018);
  block(g, MAT.wall, 0, (HEAD + floor.ceiling + .09) / 2, 0,
    width, floor.ceiling + .09 - HEAD, depth);
  // A shallow public ledge joins the two traced desk tops without turning
  // the CAD opening into a full-depth freestanding reception counter.
  block(g, MAT.corian, 0, COUNTER - .0225, .05, width - .012, .045, .28);
  block(g, finish.teal, 0, COUNTER - .075, .194, width - .035, .032, .016);
  for (const side of [-1, 1]) {
    block(g, finish.frame, side * (width - .028) / 2, (COUNTER + HEAD) / 2, 0,
      .028, HEAD - COUNTER, .065);
    const glass = pane(g, finish.glass, side * width / 4, (GLASS_BOTTOM + HEAD) / 2,
      0, width / 2 - .032, HEAD - GLASS_BOTTOM - .032);
    glass.name = '发药窗 · 上半幅玻璃';
  }
  for (const y of [GLASS_BOTTOM, HEAD]) block(g, finish.frame, 0, y, 0, width, .03, .065);
  block(g, finish.frame, 0, (GLASS_BOTTOM + HEAD) / 2, 0, .028, HEAD - GLASS_BOTTOM, .062);
  const plaque = roomHeaderPlaque('急诊药房 · 取药窗口', { width: 1.56, height: .18 });
  plaque.position.set(0, 2.43, depth / 2 + .002);
  plaque.userData.serviceWindowPlaque = 'pharmacy';
  g.add(plaque);
  sign(g, 0, 1.96, .044, 0, width - .18, .21,
    '请核对姓名 · 凭取药凭证领药', '', { kind: 'room', theme: 'clinical' });
  sign(g, 0, .50, depth / 2 + .03, 0, width - .16, .25,
    '取 药', 'PRESCRIPTION COLLECTION', { theme: 'clinical' });
  const blade = roomSideSign('取药');
  blade.position.set(0, 2.85, depth / 2);
  blade.name = '急诊药房 · 三角取药指示牌';
  blade.userData.pharmacyBlade = true;
  g.add(blade);
  collision.add([rectangle(edge.x + .05, edge.z, width, .28, TURN)]);

  for (const [i, [left, north, right, south]] of window.worktops.entries()) {
    const x = (left + right) / 2, z = (north + south) / 2;
    const table = desk({ w: south - north, d: right - left, h: COUNTER, mat: MAT.corian, drawers: false });
    table.name = `急诊药房 · 原图发药桌 ${i + 1}`;
    table.position.set(x, 0, z); table.rotation.y = -TURN;
    table.userData.pharmacyDesk = { bounds: [left, north, right, south] };
    group.add(table);
    collision.add([rectangle(x, z, south - north, right - left, TURN)]);
    const pc = computer({ scale: .67, pharmacy: true });
    pc.name = `急诊药房 · 发药电脑 ${i + 1}`;
    pc.userData.pharmacyComputer = true;
    pc.position.set(right - .12, COUNTER, z - .20); pc.rotation.y = -TURN;
    group.add(pc);
    // Prescription tray and a small label printer leave the front transfer
    // edge clear and fit completely inside the original 449 mm deep desks.
    block(table, MAT.plasticGrey, -.30, COUNTER + .037, -.035, .24, .074, .21);
    block(table, MAT.bedSheet, -.30, COUNTER + .079, -.016, .20, .009, .16);
    block(table, MAT.plasticWhite, .29, COUNTER + .046, -.055, .22, .092, .18);
    block(table, MAT.plasticDark, .29, COUNTER + .082, .037, .14, .012, .009);
  }
  return g;
}

function medicationShelf(title) {
  const g = new THREE.Group();
  g.name = `急诊药房 · ${title}药架`;
  g.userData.pharmacyFixture = 'shelf';
  const w = 1.16, d = .42;
  block(g, MAT.plasticGrey, 0, .025, 0, w - .045, .05, d - .04);
  block(g, finish.panel, 0, 1.02, -.197, w, 1.96, .026);
  for (const side of [-1, 1]) block(g, MAT.plasticWhite, side * .568, 1.02, 0, .024, 1.96, d);
  for (const y of [.12, .48, .84, 1.20, 1.56, 1.93]) {
    block(g, MAT.plasticWhite, 0, y, 0, w, .025, d);
    if (y > 1.6) continue;
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * .176;
      block(g, i % 3 === 0 ? MAT.plasticGrey : MAT.bedSheet, x, y + .096, -.017, .145, .166, .21);
      block(g, i % 2 ? finish.teal : MAT.blueAccent, x, y + .088, .092, .112, .038, .006);
      block(g, MAT.plasticGrey, x, y + .137, .096, .076, .009, .005);
    }
  }
  sign(g, 0, 1.79, .226, 0, 1.01, .15, title, '', { kind: 'room', theme: 'clinical' });
  return g;
}

function medicationFridge() {
  const g = new THREE.Group();
  g.name = '急诊药房 · 药品冷藏柜';
  g.userData.pharmacyFixture = 'fridge';
  block(g, MAT.plasticDark, 0, .0125, 0, .60, .025, .57);
  block(g, MAT.plasticWhite, 0, .88, 0, .65, 1.72, .62);
  block(g, MAT.plasticGrey, 0, .90, .317, .60, 1.47, .028);
  block(g, MAT.plasticWhite, 0, .90, .336, .54, 1.40, .015);
  block(g, MAT.chrome, .235, 1.10, .369, .025, .33, .035);
  block(g, MAT.plasticDark, 0, 1.63, .337, .29, .087, .012);
  sign(g, 0, 1.39, .35, 0, .46, .17, '药品冷藏', '', { kind: 'room', theme: 'clinical' });
  return g;
}

export function furnishPharmacy(rig, floor) {
  const window = floor.windows.find(w => w.type === 'pharmacy');
  if (!window) return;
  const edge = span(window.a, window.b);
  const place = (item, x, z, yaw, size) => {
    if (!rig.place(item, x, z, yaw, size)) throw new Error(`急诊药房陈设净空不足：${item.name}`);
  };
  for (const [i, desk] of window.worktops.entries()) {
    const chair = officeChair({ color: MAT.fabricTeal });
    chair.name = `急诊药房 · 发药座椅 ${i + 1}`;
    chair.userData.pharmacyFixture = 'chair';
    place(chair, 5.02, (desk[1] + desk[3]) / 2, TURN, [.62, .62]);
  }
  // Solid south wall, clear of the west facade windows and both north doors.
  for (const [x, title] of [[.98, '口服药品'], [2.36, '外用药品'], [3.74, '发药周转']])
    place(medicationShelf(title), x, 8.22, Math.PI, [1.16, .42]);
  place(medicationFridge(), 4.84, 3.83, 0, [.65, .62]);

  const bench = desk({ w: 1.76, d: .70, h: .90, mat: MAT.corian });
  bench.name = '急诊药房 · 摆药核对台';
  bench.userData.pharmacyFixture = 'checking-bench';
  for (const side of [-1, 1]) {
    block(bench, side < 0 ? MAT.blueAccent : MAT.plasticGrey, side * .44, .942, -.07, .53, .083, .36);
    block(bench, MAT.bedSheet, side * .44, .989, -.07, .43, .012, .26);
  }
  sign(bench, 0, .62, .365, 0, 1.31, .21, '摆药 · 核对', '', { kind: 'room', theme: 'clinical' });
  place(bench, 2.70, 6.15, 0, [1.76, .75]);
  rig.exhibit('急诊药房 · 发药窗口', '一层 / 急诊摆药',
    '建筑14原图标注发药窗口，保留2200窗洞与两个内侧发药桌。上半幅玻璃、下部取药开口；内设发药电脑、摆药核对台和分类药架。装修与设备为预览方案。',
    6.55, edge.z);
}

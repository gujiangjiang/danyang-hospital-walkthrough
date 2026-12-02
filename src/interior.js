import * as THREE from 'three';
import { MAT } from './materials.js';
import { finish, sign } from './finishes.js';
import { block, inPolygon, rectangle, span, surface } from './geometry.js';
import * as prop from './props.js';

const TURN = Math.PI / 2;
const W = TURN;
const E = -TURN;

function onObject(root, item, x, y, z, yaw = 0) {
  item.position.set(x, y, z);
  item.rotation.y = yaw;
  root.add(item);
  return item;
}

function groundShadow(root, x, z, w, d, yaw) {
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.34, d * 1.38), finish.shadow);
  plane.rotation.set(-Math.PI / 2, 0, yaw);
  plane.position.set(x, .008, z);
  root.add(plane);
}

function workPod(name, width = 1.4) {
  const g = prop.desk({ w: width, d: .70, mat: MAT.laminate });
  onObject(g, prop.computer({ scale: .92 }), -.18, .757, -.06, .1);
  onObject(g, prop.officeChair(), -.22, 0, .58, Math.PI);
  block(g, MAT.plasticWhite, width * .34, .79, -.075, .27, .07, .19);
  for (let i = 0; i < 3; i++) block(g, [MAT.blueAccent, MAT.laminate, MAT.blanket][i], width * .35, .774 + .012 * i, .18, .22, .013, .31, -.10 * i);
  if (name === '控制室') onObject(g, prop.computer({ scale: .79 }), .37, .757, -.18, -.24);
  return g;
}

function phone(group, x, y, z) {
  block(group, MAT.plasticDark, x, y + .019, z, .16, .038, .18);
  block(group, MAT.plasticDark, x - .047, y + .042, z, .042, .048, .19);
  block(group, MAT.screen, x + .021, y + .039, z - .045, .068, .013, .043);
}

export function buildCashierWindow(group, floor, window, collision) {
  const edge = span(window.a, window.b);
  const g = new THREE.Group();
  g.position.set(edge.x, 0, edge.z);
  g.rotation.y = edge.yaw;
  group.add(g);

  // C2815: an original 2800 × 1500 mm opening. The fitted left counter
  // steps down for wheelchair access; its recessed face leaves knee room.
  const width = edge.length;
  const bay = width / 2;
  const depth = window.depth;
  const wallFace = depth / 2;
  const head = .80 + window.height;
  block(g, MAT.wall, 0, (head + floor.ceiling + .09) / 2, 0, width, floor.ceiling + .09 - head, depth);
  block(g, finish.frame, 0, head - .018, 0, width, .036, .095);
  block(g, finish.frame, 0, 1.51, 0, .072, head - .72, .105);
  sign(g, 0, head + .29, wallFace + .029, 0, width - .14, .34, '挂号收费', 'REGISTRATION / CASHIER',
    { theme: 'clinical' });

  for (const [side, sill, title] of [[-1, .77, '无障碍低位窗口'], [1, .96, '挂号 · 收费']]) {
    const x = side * bay / 2;
    const recess = side < 0 ? -.27 : -.052;
    const baseDepth = side < 0 ? .25 : .30;
    const slot = .37;
    const glassBottom = sill + .18;
    const glassTop = head - .037;
    const plank = (bay - slot) / 2;
    block(g, finish.panel, x, sill / 2, recess, bay - .05, sill, baseDepth);
    block(g, finish.skirting, x, .062, recess + baseDepth / 2, bay - .09, .124, .025);
    block(g, MAT.corian, x, sill - .024, -.065, bay - .006, .050, .70);
    block(g, finish.teal, x, sill - .071, .257, bay - .08, .026, .021);
    block(g, MAT.steel, x, sill + .006, .136, slot + .05, .018, .24);

    // Separate the glass into upper and side panes so the document slot
    // remains a real opening. A circular intercom sits over each slot.
    block(g, finish.glass, x, (glassBottom + glassTop) / 2, 0, bay - .048, glassTop - glassBottom, .014);
    for (const edgeSide of [-1, 1]) {
      const offset = edgeSide * (slot / 2 + plank / 2);
      block(g, finish.glass, x + offset, (sill + glassBottom) / 2, 0, plank - .021, glassBottom - sill, .014);
      block(g, finish.frame, x + offset, sill + .014, 0, plank - .009, .029, .067);
    }
    block(g, finish.frame, x + side * bay / 2 - side * .016, (sill + head) / 2, 0, .046, head - sill, .105);
    block(g, finish.frame, x, 2.062, 0, bay - .052, .039, .074);
    sign(g, x, 2.062, .063, 0, bay - .145, .152, title, '',
      { theme: side < 0 ? 'inpatient' : 'clinical', kind: 'room', code: side < 0 ? '01' : '02' });
    const grille = new THREE.Mesh(new THREE.CylinderGeometry(.054, .054, .022, 24), MAT.steel);
    grille.rotation.x = TURN;
    onObject(g, grille, x, 1.32, .020);
    for (const dx of [-.025, 0, .025]) block(g, MAT.wallDark, x + dx, 1.32, .034, .009, .023, .007);
    block(g, MAT.plasticDark, x + .42, sill + .056, .159, .165, .088, .149);
    block(g, MAT.screen, x + .42, sill + .103, .175, .105, .009, .088);

    onObject(g, prop.computer({ scale: .71 }), x + .22, sill + .004, -.29, Math.PI);
    onObject(g, prop.officeChair(), x + .11, 0, -.86);
    phone(g, x - .38, sill + .006, -.282);
  }
  block(g, finish.frame, 0, .44, 0, .065, .88, .18);
  collision.add([rectangle(edge.x, edge.z, width, .70, edge.yaw)]);
}

function counter(width, name, theme, pods = 2) {
  const g = new THREE.Group();
  const accent = theme === 'emergency' ? finish.clay : finish.teal;
  block(g, finish.greige, 0, .535, 0, width, .98, .69);
  block(g, finish.skirting, 0, .067, -.02, width - .095, .135, .61);
  block(g, MAT.corian, 0, 1.061, 0, width + .105, .061, .777);
  block(g, finish.quartz, 0, .55, .352, width - .08, .75, .045);
  block(g, accent, 0, .973, .368, width - .08, .082, .036);
  const under = new THREE.MeshBasicMaterial({ color: theme === 'emergency' ? 0xffdcba : 0xc8f3de });
  block(g, under, 0, .88, .381, width - .14, .009, .02);
  sign(g, 0, .62, .382, 0, Math.min(1.58, width - .13), .28, name, '', { kind: 'room', theme });
  for (let i = 0; i < pods; i++) {
    const x = (i - (pods - 1) / 2) * Math.min(width / pods, 1.5);
    onObject(g, prop.computer({ scale: .82 }), x, 1.096, .063, Math.PI);
    onObject(g, prop.officeChair(), x, 0, -.70);
    phone(g, x + .38, 1.096, -.06);
  }
  return g;
}

function posterBank(group, x, z, yaw, names) {
  names.forEach((title, i) => {
    const shift = (i - (names.length - 1) / 2) * .77;
    onObject(group, prop.poster({ w: .66, h: .85, title, tint: i % 2 ? '#f3eadb' : '#e5ede5' }),
      x + Math.cos(yaw) * shift, 1.69, z - Math.sin(yaw) * shift, yaw);
  });
}

function hanging(group, floor, x, z, yaw, w, title, sub, arrow, theme = 'clinical', back) {
  const node = sign(group, x, floor.ceiling - .53, z, yaw, w, .405, title, sub, { arrow, theme, back });
  for (const s of [-1, 1]) block(node, MAT.steel, s * w * .37, .367, 0, .018, .35, .018);
}

function routeStripe(group, x, z, width, depth, color, yaw = 0) {
  surface(group, [rectangle(x, z, width, depth, yaw)], .009, color);
}

function precautions(group, x, z, yaw, title, subtitle) {
  const plaque = sign(group, x, 2.11, z, yaw, .79, .225, title, subtitle, { theme: 'emergency', kind: 'room' });
  block(plaque, MAT.red, .35, .157, 0, .105, .046, .080);
}

function ct() {
  const g = new THREE.Group();
  const profile = [[.398, -.38], [.45, -.49], [.58, -.545], [.94, -.526], [1.065, -.447], [1.097, -.25],
    [1.097, .23], [1.066, .416], [.985, .494], [.55, .524], [.432, .48], [.397, .398], [.398, -.38]];
  const shell = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 64), MAT.plasticWhite);
  shell.rotation.x = TURN;
  shell.position.y = 1.24;
  g.add(shell);
  const bore = new THREE.Mesh(new THREE.CylinderGeometry(.399, .399, .82, 64, 1, true), MAT.darkMetal);
  bore.material = MAT.darkMetal.clone();
  bore.material.side = THREE.BackSide;
  bore.rotation.x = TURN;
  bore.position.y = 1.24;
  g.add(bore);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.47, .015, 8, 64), MAT.ledBlue);
  ring.position.set(0, 1.24, .507);
  g.add(ring);
  block(g, MAT.plasticWhite, 0, .25, -.01, 1.92, .50, .915);
  block(g, MAT.darkMetal, 0, .085, .90, .69, .16, 2.55);
  block(g, MAT.steel, 0, .38, 1.42, .435, .72, 1.06);
  block(g, MAT.plasticGrey, 0, .73, 1.33, .63, .24, 1.3);
  block(g, MAT.plasticWhite, 0, .872, 1.16, .56, .11, 2.31);
  block(g, MAT.blanket, 0, .953, 1.16, .48, .082, 2.09);
  block(g, MAT.bedSheet, 0, 1.012, .32, .42, .062, .34);
  sign(g, -.722, 1.47, .493, 0, .31, .102, 'CT   01', '', { kind: 'room', theme: 'clinical' });
  for (const s of [-1, 1]) {
    block(g, MAT.plasticGrey, s * .75, 1.03, .44, .24, .26, .088);
    for (let i = 0; i < 4; i++) block(g, i === 0 ? MAT.ledGreen : MAT.plasticDark, s * .75 + .039 * (i - 1.5), 1.065, .489, .021, .022, .015);
  }
  return g;
}

function dsaGantry() {
  const g = new THREE.Group();
  const arm = new THREE.Mesh(new THREE.TorusGeometry(.865, .077, 14, 56, Math.PI * 1.43), MAT.plasticWhite);
  arm.rotation.set(0, TURN, -.29);
  onObject(g, arm, -.23, 1.04, .02, TURN);
  const yoke = new THREE.Mesh(new THREE.TorusGeometry(.93, .052, 10, 56, Math.PI * 1.43), MAT.aluminium);
  yoke.rotation.set(0, TURN, -.29);
  yoke.position.set(-.23, 1.04, .02);
  g.add(yoke);
  block(g, MAT.plasticGrey, -.32, 2.66, .05, .34, .71, .44);
  block(g, MAT.steel, -.32, 2.99, .04, 2.62, .04, .34);
  block(g, MAT.plasticWhite, -.29, 1.77, -.60, .51, .27, .44, .15);
  block(g, MAT.darkMetal, -.29, 1.618, -.60, .40, .03, .38, .15);
  block(g, MAT.plasticWhite, -.29, .34, .61, .40, .32, .47);
  onObject(g, prop.patientMonitor({ mount: 'arm' }), 1.0, 1.98, -.53, -.5);
  return g;
}

function showcase(rig, floor) {
  const { group, place, exhibit, bed } = rig;
  const fixed = (item, x, z, yaw, size) => place(item, x, z, yaw, size, false);
  const banner = (x, z, yaw, w, title, sub, arrow, theme) => hanging(group, floor, x, z, yaw, w, title, sub, arrow, theme,
    { title: floor.id === 1 ? '急救大厅 · 出入口' : '电梯 · 楼层导览', sub: 'LIFT / EXIT', arrow: '↑' });
  if (floor.id === 1) {
    fixed(counter(3.93, '预检分诊', 'emergency'), 24.41, 41.18, -2.32, [4.14, .85]);
    sign(group, 26.66, 2.24, 41.29, -2.34, 3.2, .61, '丹阳市人民医院', '急诊部 · 预检分诊', { theme: 'emergency', kind: 'tall' });
    onObject(group, prop.tvDisplay({ w: 1.47, title: '急诊叫号', sub: '请在候诊区等候' }), 26.58, 1.84, 42.08, -2.34);
    for (let i = 0; i < 18; i++) block(group, MAT.wood, 26.28 - i * .077, 1.09, 41.18 + i * .076, .039, 1.90, .039, -.79);
    banner(17.8, 37.36, 0, 4.26, '急诊部  ·  急救大厅', '挂号收费  /  影像检查  /  抢救室', '↑', 'emergency');
    banner(20.78, 34.78, 0, 3.80, '抢救室 · 急诊医技', 'RESUSCITATION  /  IMAGING', '↑', 'emergency');
    banner(9.66, 14.96, 0, 3.36, '急诊电梯 · 影像检查', 'JZ1 / JZ2     CT / DR', '↑');
    banner(34.76, 5.97, .02, 3.05, 'CT · DR · 控制室', 'DIAGNOSTIC IMAGING', '←');
    banner(40.98, 16.65, 0, 3.88, '内科住院部 · 病员电梯', 'INPATIENT ELEVATORS', '↑', 'inpatient');
    banner(42.27, 25.39, 0, 3.70, '探视门厅 · 导医', 'INPATIENT RECEPTION', '↑', 'inpatient');
    for (const z of [38.73, 40.47, 42.40]) fixed(prop.benchRow(7, { color: MAT.fabricTeal }), 11.17, z, Math.PI, [3.64, .50]);
    fixed(prop.selfKiosk(), 18.82, 35.95, 0, [.63, .53]);
    fixed(prop.selfKiosk(), 19.62, 35.95, 0, [.63, .53]);
    fixed(prop.selfKiosk(), 19.58, 43.41, Math.PI, [.61, .55]);
    fixed(prop.selfKiosk(), 20.40, 43.41, Math.PI, [.61, .55]);
    fixed(prop.wheelchair(), 25.94, 38.9, -1.15, [.68, .87]);
    fixed(prop.plant(), 23.9, 43.04, 0, [.48, .53]);
    fixed(prop.plant(), 9.22, 36.36, 0, [.51, .52]);
    fixed(prop.binPair(), 14.37, 43.35, 0, [.72, .34]);
    fixed(prop.sanitizerStand(), 16.36, 40.65, 0, [.32, .34]);
    fixed(prop.benchRow(3), 34.02, 17.83, TURN, [1.60, .52]);
    for (const z of [24.05, 27.08]) fixed(prop.benchRow(4, { color: MAT.fabricGrey }), 35.13, z, TURN, [2.10, .55]);
    for (const x of [35.67, 47.73]) fixed(prop.plant({ s: 1.34 }), x, 29.2, 0, [.65, .63]);
    fixed(counter(2.65, '导医', 'inpatient', 2), 47.38, 18.97, -TURN, [2.78, .82]);
    fixed(prop.wheelchair(), 47.9, 24.62, TURN, [.68, .82]);
    fixed(prop.waterDispenser(), 35.10, 23.08, TURN, [.45, .42]);
    onObject(group, prop.wallClock(), 48.31, 2.54, 25.46, -TURN);
    sign(group, 24.06, 2.23, 35.61, 0, 2.28, .58, '急诊就诊指引', '分诊  ›  挂号  ›  就诊  ›  检查', { theme: 'light', kind: 'tall' });
    posterBank(group, 9.06, 39.9, TURN, ['急诊就诊须知', '胸痛卒中识别', '自助服务']);
    routeStripe(group, 17.32, 40.2, .075, 6.38, finish.clay);
    routeStripe(group, 42.21, 27.72, .077, 3.84, finish.teal);
    routeStripe(group, 44.01, 24.21, 3.67, .077, finish.teal);
    sign(group, 17.37, 3.095, 43.86, 0, 3.66, .51, '急 诊 急 救', 'EMERGENCY DEPARTMENT', { theme: 'emergency' });
    sign(group, 42.12, 3.34, 30.17, 0, 4.52, .53, '内科住院部入口', 'INPATIENT ENTRANCE', { theme: 'inpatient' });

    const ctYaw = 1.28;
    fixed(ct(), 23.57, 2.84, ctYaw, [2.26, 1.08]);
    rig.collision.add([rectangle(23.57 + Math.sin(ctYaw) * 1.28, 2.84 + Math.cos(ctYaw) * 1.28, .69, 2.10, ctYaw)]);
    fixed(prop.drSystem(), 34.12, 2.56, .20, [2.75, 2.67]);
    sign(group, 23.47, 2.31, .77, 0, 2.25, .36, 'CT 检查室', 'COMPUTED TOMOGRAPHY', { theme: 'clinical' });
    sign(group, 35.02, 2.30, .77, 0, 1.99, .35, 'DR 检查室', 'DIGITAL RADIOGRAPHY', { theme: 'clinical' });
    place(prop.medCart(), 21.25, 1.58, .18, [.60, .48]);
    precautions(group, 22.16, 5.42, 0, 'CT 检查', '检查中请勿进入');
    precautions(group, 31.67, 5.42, 0, 'DR 检查', '影像检查室');
    fixed(prop.ultrasound(), 13.94, 9.57, TURN, [.62, .58]);
    fixed(prop.examBed(), 15.30, 11.55, Math.PI, [.71, 1.97]);
    fixed(prop.stretcher(), 28.87, 33.15, TURN, [.85, 2.08]);
    for (const [x, z, yaw] of [[25.68, 11.62, E], [25.68, 14.27, E], [25.68, 17.42, E],
      [17.99, 15.54, 0], [20.81, 15.62, 0], [13.43, 16.24, -.76], [15.32, 18.31, -.76],
      [18.20, 20.82, Math.PI], [21.1, 20.82, Math.PI], [18.34, 24.12, 0],
      [18.25, 28.07, Math.PI], [21.00, 28.13, Math.PI], [29.08, 24.32, 0],
      [26.26, 28.34, Math.PI], [29.08, 28.48, Math.PI], [26.26, 31.33, 0]]) bed(x, z, yaw, true);
    fixed(counter(3.89, '医护工作站', 'emergency', 2), 25.22, 22.28, -TURN, [4.03, .80]);
    fixed(prop.medCart(), 22.1, 24.67, Math.PI, [.63, .55]);
    fixed(prop.medCart(), 22.2, 18.53, .08, [.64, .58]);
    fixed(prop.linenTrolley(), 29.9, 22.9, TURN, [.66, .58]);
    for (const [x, z, title] of [[18.17, 29.20, '胸痛'], [21.04, 29.20, '心肺'], [26.20, 29.20, '卒中']])
      sign(group, x, 2.22, z, Math.PI, .98, .21, title, '抢救床位', { theme: 'emergency', kind: 'room' });
    exhibit('CT 扫描机', '一层 / 急诊医技', '可从机房侧观察扫描架、检查床和隔墙上的防护观察窗。设备外观为预览模型。', 24.81, 3.62);
    exhibit('DR 数字化摄影', '一层 / 急诊医技', '可在摄影室查看立式探测器、检查床及 X 光球管的空间关系。', 34.14, 3.12);
    exhibit('抢救与床旁监护', '一层 / 急诊急救', '依照平面布置复原床位方向，配置围帘、床旁监护仪、吊臂、治疗车与护士工作台。', 22.68, 26.21);
  } else if (floor.id === 2) {
    banner(40.76, 6.52, 0, 4.62, '急诊检验 · 采样', 'EMERGENCY LABORATORY', '↑');
    banner(29.32, 15.08, 0, 3.52, '成人输液区 · 护士站', 'INFUSION  /  NURSE STATION', '↑', 'inpatient');
    banner(20.73, 8.44, 0, 3.92, '儿童输液区 · 雾化', 'PEDIATRIC INFUSION', '↑', 'inpatient');
    banner(7.11, 29.34, 0, 3.31, '急诊手术 · DSA', 'OPERATING SUITE', '↑', 'clinical');
    banner(40.63, 14.82, Math.PI, 3.42, '病员电梯厅', 'INPATIENT ELEVATORS', '↑', 'inpatient');
    for (const z of [17.36, 18.67, 20.0, 21.29, 23.01, 24.21, 25.41, 26.65, 27.88]) {
      for (const [i, x] of [22.54, 24.22, 26.19, 27.82].entries()) {
        if (z > 24.7 && i === 3 && z !== 26.65) continue;
        for (const s of [-.28, .28]) place(prop.infusionChair(), x + s, z, 0, [.51, .73]);
        place(prop.ivPole(), x + .45, z - .25, 0, [.15, .15]);
      }
    }
    for (const z of [8.92, 12.11]) {
      for (const x of z < 10 ? [20.45, 22.5, 24.56, 26.48] : [15.5, 17.5, 19.58, 21.64, 23.65, 25.64]) {
        place(prop.infusionChair(), x, z, TURN, [.61, .85]);
        place(prop.ivPole(), x + .04, z + .50, 0, [.17, .17]);
      }
    }
    fixed(counter(3.2, '穿刺 · 护士站', 'inpatient', 2), 18.8, 19.2, TURN, [3.38, .89]);
    fixed(counter(1.8, '穿刺', 'clinical', 1), 19.83, 17.15, 0, [1.9, .80]);
    sign(group, 25.70, 2.32, 27.13, Math.PI, 3.54, .61, '成人输液区', 'ADULT INFUSION', { theme: 'inpatient', kind: 'tall' });
    posterBank(group, 26.95, 8.22, 0, ['儿童输液', '轻声等候']);
    place(prop.waterDispenser(), 28.12, 23.03, -TURN, [.42, .46]);
    place(prop.supplyTrolley(), 21.15, 20.76, 0, [.69, .50]);
    place(prop.binPair(), 21.0, 25.66, 0, [.70, .42]);
    place(prop.plant(), 30.35, 24.95, 0, [.53, .55]);
    for (const [x, z, yaw] of [[29.92, 9.07, E], [29.89, 11.09, E], [29.92, 13.02, E], [15.33, 10.19, Math.PI]]) bed(x, z, yaw, false, false);
    for (const z of [.85, 2.66, 5.02]) {
      const stations = z > 4 ? [27.65, 30.92, 34.2, 37.5, 40.74, 43.92, 49.72, 51.9] : [26.0, 30.3, 34.7, 39.0, 43.5, 47.75, 51.2];
      for (const x of stations)
        place(prop.labBench({ w: 2.65, d: .77 }), x, z, z > 4 ? Math.PI : 0, [2.65, .80]);
    }
    for (const [x, z] of [[31.5, 2.66], [38.4, .81], [41.18, 4.95], [47.1, 2.67], [23.76, .04]])
      place(prop.analyzer(), x, z, 0, [.93, .63]);
    fixed(counter(2.37, '采样', 'clinical', 2), 20.73, 1.77, -TURN, [2.48, .83]);
    for (const z of [1.57, 3.07]) place(prop.sideChair(), 18.55, z, TURN, [.59, .55]);
    fixed(prop.operatingTable(), 2.66, 28.05, .11, [.82, 2.15]);
    onObject(group, prop.surgicalLight(), 2.69, 1.97, 26.98);
    fixed(prop.anesthesiaMachine(), 3.98, 27.15, -.25, [.65, .61]);
    fixed(prop.medCart(), 4.36, 29.39, TURN, [.62, .56]);
    fixed(prop.biosafetyCabinet(), .66, 28.97, TURN, [1.17, .80]);
    fixed(prop.operatingTable(), 17.44, 39.03, -TURN, [.83, 2.16]);
    onObject(group, dsaGantry(), 17.2, 0, 39.25);
    fixed(prop.anesthesiaMachine(), 15.50, 40.23, .1, [.68, .63]);
    fixed(prop.labBench({ w: 2.7 }), 19.42, 42.4, Math.PI, [2.7, .75]);
    precautions(group, 17.38, 36.75, 0, 'DSA 介入室', '检查中请勿进入');
    for (const x of [-.25, 1.35, 2.9, 4.44]) bed(x, 38.05, 0, false, false);
    exhibit('急诊检验 · 样本工作台', '二层 / 急诊检验', '检验大厅沿原墙线设置带窗台的玻璃隔断，保留采样、人员、耗材及污物出入口。室内陈设包括工作台、分析仪与样本架。', 39.65, 3.83);
    exhibit('DSA 介入设备', '二层 / 手术与 DSA', '这里预览 C 形臂、介入检查床、监护设备与控制室之间的关系。', 17.6, 40.20);
    exhibit('预留急诊手术', '二层 / 急诊手术区', '图纸标注为预留用房。本预览以手术台、双头无影灯、麻醉机、洁净饰面及旁侧刷手准备空间演示使用情境。', 2.8, 28.72);
  } else {
    banner(39.53, 15.12, 0, 4.18, '急诊病房 · 护士站', 'EMERGENCY WARD', '→', 'inpatient');
    banner(39.39, 6.73, 0, 3.92, '急诊留观 · 护理单元', 'OBSERVATION WARD', '←', 'inpatient');
    banner(8.12, 15.64, .02, 3.22, 'EICU · 急诊重症监护', 'EMERGENCY INTENSIVE CARE', '↑', 'emergency');
    banner(8.44, 26.31, TURN, 2.88, 'EICU · 医护通道', 'INTENSIVE CARE UNIT', '←', 'emergency');
    fixed(counter(3.48, '护士站', 'inpatient', 2), 29.04, 10.44, TURN, [3.57, .82]);
    fixed(counter(3.16, 'EICU 护士站', 'clinical', 2), 4.66, 24.65, -TURN, [3.25, .88]);
    sign(group, -1.71, 2.37, 25.08, TURN, 2.90, .55, 'EICU  急诊重症监护', '床旁监护  /  医护工作区', { theme: 'clinical', kind: 'tall' });

    // Traced bed centres and head-wall orientation, grouped by room/row.
    const wardBeds = [
      [17.93, W, [2.49, 4.14]], [22.92, E, [2.49, 4.14]], [25.09, W, [2.49, 4.14]], [28.89, W, [2.49, 4.14]],
      [43.21, W, [1.91, 3.50]], [47.91, E, [1.91, 3.50]], [50.55, W, [1.91, 3.50]],
      [64.88, E, [7.72, 9.57]], [58.91, E, [12.28, 14.26]], [55.32, E, [16.36, 17.97]],
      [61.13, W, [11.61, 13.30]], [64.88, E, [11.61, 13.30]],
      [25.13, W, [18.81, 20.93]], [30.14, E, [18.27, 19.96, 21.64]], [32.28, W, [18.27, 19.96, 21.64]],
      [35.93, W, [18.01, 19.78, 21.45]], [40.90, E, [18.27, 19.96, 21.64]], [43.12, W, [18.27, 19.96, 21.64]],
      [48.02, E, [19.45, 21.68]], [50.28, W, [18.27, 19.96, 21.64]],
    ];
    for (const [x, yaw, row] of wardBeds) for (const z of row) bed(x, z, yaw);
    bed(33.64, 2.35, E, true);
    bed(14.51, 17.02, .81, true);
    for (const z of [16.62, 20.22, 24.74, 27.55, 31.10, 33.91, 37.20]) bed(-.53, z, W, true);
    fixed(prop.linenTrolley(), 8.87, 6.45, 0, [.56, .71]);
    fixed(prop.medCart(), 4.52, 27.95, TURN, [.59, .55]);
    fixed(prop.wheelchair(), 42.88, 14.99, TURN, [.68, .83]);
    posterBank(group, 35.50, 14.16, 0, ['病区探视', '安静护理']);
    exhibit('EICU 床旁设备', '三层 / 急诊重症监护', '可查看重症监护床、监护屏、床旁吊臂、隐私围帘和护士站的布置。图纸护理单元标注 55 床，其中 EICU 7 床。', .73, 24.45);
  }
}

function fitRooms(rig, floor) {
  const { group, place, collision } = rig;
  const set = new Set();
  const doorCenters = floor.doors.map(d => [(d.a[0] + d.b[0]) / 2, (d.a[1] + d.b[1]) / 2]);
  for (const room of floor.districts) {
    const { name, kind, poly, x, z } = room;
    if (poly && set.has(poly) && kind !== 'clinic' && kind !== 'wc') continue;
    const zone = (a, b) => !poly || inPolygon(poly, a, b) || Math.hypot(a - x, b - z) < 1.08;
    const put = (item, offsets, size, yaw = 0) => {
      for (const [dx, dz] of offsets) {
        const a = x + dx, b = z + dz;
        if (!zone(a, b) || doorCenters.some(([p, q]) => Math.hypot(a - p, b - q) < .73)) continue;
        if (place(item, a, b, yaw, size)) return true;
      }
      return false;
    };
    const work = [[-.65, -.58], [.58, -.72], [0, -.75], [0, 0], [.8, .3]];
    const tall = [[-.78, .85], [.93, -.92], [-.83, -.9], [.81, .84], [0, -.88], [0, .70]];
    const service = [[-.64, -.75], [0, -.85], [.68, .77], [0, .85], [0, 0]];
    const narrow = [[1.05, -.22], [-.75, -.43], [.62, .38], [-.66, .45], [0, 0]];
    let fitted = false;
    switch (kind) {
      case 'clinic': case 'ecg': case 'dental': case 'ultrasound': case 'control': case 'office': case 'meeting':
        fitted = put(workPod(name, kind === 'meeting' ? 2.55 : 1.34), work, [kind === 'meeting' ? 2.56 : 1.35, .75]);
        if (fitted) put(prop.sideChair(), [[.14, 1.07], [1.16, .56]], [.42, .46], Math.PI);
        if (kind === 'ecg') {
          put(prop.ecgMachine(), [[.62, .9], [-.75, .63], [-1.5, 0]], [.48, .49], TURN);
          put(prop.examBed(), [[-1.57, .11], [.94, .81], [-1.13, .48]], [.71, 1.86], TURN);
        } else if (kind === 'dental') {
          const chair = prop.infusionChair();
          chair.scale.set(1.1, .98, 1.4);
          put(chair, [[-1.28, -.82], [1.27, .48], [-1.04, .68]], [.75, 1.33], TURN);
        } else if (kind === 'clinic') {
          put(prop.examBed(), [[-1.69, .70], [-.52, 1.18], [1.11, -.73], [1.20, .39]], [.72, 1.91], TURN);
          put(prop.sinkUnit({ mirror: false, width: .65 }), [[1.32, .85], [-1.22, -.86]], [.67, .48]);
        }
        put(prop.cabinet({ w: .72, h: 1.58 }), tall, [.72, .48], TURN);
        break;
      case 'nurse':
        if (!/工作站/.test(name) && Math.abs(x - 29.0) > 1.2 && Math.abs(x - 18.8) > 1.6 && Math.abs(x - 5) > 1.0)
          fitted = put(counter(1.44, '护士站', 'inpatient', 1), service, [1.58, .74]);
        break;
      case 'treatment': case 'scrub': case 'wash': case 'wc':
        if (kind === 'wc') fitted = put(prop.toiletStall(), narrow, [.72, .74], TURN);
        if (kind === 'scrub') fitted = put(prop.scrubSink(), service, [1.26, .52], Math.PI);
        if (kind !== 'scrub') fitted = put(prop.sinkUnit({ width: kind === 'wash' ? .95 : .73 }), service, [.78, .47], TURN) || fitted;
        if (kind === 'treatment') {
          put(prop.medCart(), tall, [.62, .62]);
          put(prop.examBed(), [[-.74, -.55], [.72, .75], [-.32, .51]], [.72, 1.92]);
        }
        break;
      case 'locker':
        fitted = put(prop.lockers(4), service, [1.69, .48], Math.PI);
        put(prop.lockers(3), tall, [1.26, .47], TURN);
        put(prop.benchRow(2, { color: MAT.fabricGrey }), [[.22, .29], [0, 0]], [1.05, .50]);
        break;
      case 'duty':
        fitted = put(prop.hospitalBed({ blanket: true }), [[-.59, .63], [1.0, .62], [0, 0]], [1.02, 2.13], TURN);
        put(workPod(name, 1.03), [[.67, -.98], [-.66, -.82]], [1.03, .71]);
        put(prop.cabinet({ w: .66, h: 1.7 }), tall, [.67, .45], TURN);
        break;
      case 'store': case 'pharmacy':
        fitted = put(prop.shelving(), tall, [1.22, .50], TURN);
        put(prop.shelving(), service, [1.23, .50]);
        if (kind === 'pharmacy') put(counter(2.8, '急诊摆药', 'clinical', 2), [[.72, 1.32], [0, .92], [0, 0]], [2.87, .78], -TURN);
        break;
      case 'service':
        fitted = put(prop.waterDispenser(), tall, [.45, .42]);
        put(prop.cabinet({ w: .76, h: .86, d: .46 }), service, [.76, .48]);
        break;
      case 'plant': {
        const unit = new THREE.Group();
        block(unit, finish.frame, 0, .92, 0, .63, 1.8, .43);
        block(unit, MAT.plasticGrey, 0, 1.38, .23, .42, .31, .035);
        block(unit, MAT.ledGreen, .14, 1.46, .25, .044, .048, .014);
        fitted = put(unit, narrow, [.68, .5], TURN);
        break;
      }
      default: break;
    }
    if (poly && fitted) set.add(poly);
  }

  for (const [i, [x, z, yaw]] of (floor.id === 1 ? [[8.55, 33.8, TURN], [34.45, 16.1, TURN], [48.35, 27, -TURN]]
    : floor.id === 2 ? [[32.04, 7.7, 0], [8.55, 28.2, TURN], [40.86, 16.18, Math.PI]]
    : [[34.39, 14.63, 0], [7.65, 6.4, 0], [6.54, 20.85, -TURN]]).entries()) {
    if (!collision.slab.some(p => inPolygon(p, x, z))) continue;
    onObject(group, prop.fireCabinet(), x, 0, z, yaw);
    sign(group, x + Math.sin(yaw) * .04, 2.55, z + Math.cos(yaw) * .04, yaw, .63, .14,
      '安全出口', '', { theme: 'exit', arrow: i % 2 ? '←' : '→', kind: 'room' });
  }
}

export function furnish(group, floor, collision) {
  const exhibits = [];
  const place = (item, x, z, yaw = 0, size = null, check = true) => {
    if (size) {
      const poly = rectangle(x, z, ...size, yaw);
      const corners = rectangle(x, z, size[0] * .91, size[1] * .87, yaw);
      if (check && ![[x, z], ...corners].every(([a, b]) => collision.clear(a, b, .034, false))) return false;
      collision.add([poly]);
      groundShadow(group, x, z, ...size, yaw);
    }
    onObject(group, item, x, 0, z, yaw);
    return true;
  };
  const exhibit = (label, section, detail, x, z) => exhibits.push({ label, section, detail, x, z, type: 'exhibit', range: 2.15, targetHeight: 1.1 });
  const bed = (x, z, yaw, icu = false, fitted = true) => {
    const item = prop.hospitalBed({ icu });
    if (!place(item, x, z, yaw, [1.03, 2.14], fitted)) return false;
    const setup = new THREE.Group();
    const head = icu ? -1.17 : -1.10;
    onObject(setup, prop.oxygenPanel({ y: 1.27 }), 0, 0, head);
    onObject(setup, prop.cabinet({ w: .38, h: .67, d: .38 }), .73, 0, -.70);
    if (icu) {
      onObject(setup, prop.ceilingArm({ length: .98, monitor: false }), -.29, floor.ceiling - .067, -.69, TURN);
      onObject(setup, prop.patientMonitor(), .66, 1.15, -.71, -.18);
      onObject(setup, prop.ivPole(), -.75, 0, -.43);
    }
    onObject(setup, prop.curtainTrack(2.0, { y: floor.ceiling - .24, retracted: icu ? .69 : .54 }), -.65, 0, 0, TURN);
    onObject(group, setup, x, 0, z, yaw);
    return true;
  };
  const rig = { group, place, exhibit, bed, collision };
  showcase(rig, floor);
  fitRooms(rig, floor);
  return exhibits;
}

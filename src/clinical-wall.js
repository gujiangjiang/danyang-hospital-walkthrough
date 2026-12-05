import * as THREE from 'three';
import { MAT, canvasTex } from './materials.js';
import { block, component, cylinder, finishEquipment, link, panelMaterial, rounded, screen } from './clinical-models.js';

function glassStorage(group, width, low, high, back, catheter = false) {
  const cavity = new THREE.Group(); group.add(cavity);
  if (catheter) {
    block(cavity, MAT.aluminium, 0, high - .10, back * .55, width - .07, .025, .055);
    for (const x of [-width * .28, 0, width * .28]) {
      link(cavity, [x, high - .10, back * .55], [x, high - .25, back * .55], .012, .012, MAT.steel);
      const pack = new THREE.Group(); cavity.add(pack);
      rounded(pack, MAT.plasticWhite, x, high - .79, back * .55, width * .22, 1.10, .035, .012);
      block(pack, MAT.blueAccent, x, high - .33, back * .55 + .020, width * .18, .07, .008);
      for (let i = 0; i < 6; i++) block(pack, MAT.plasticGrey, x, high - .48 - i * .11, back * .55 + .020, width * .12, .008, .006);
      pack.userData.catheterPackage = true; component(pack, 'DSA · 无菌导管长包装');
    }
  } else for (const y of [low + .35, low + .72, low + 1.08]) {
    block(cavity, MAT.aluminium, 0, y, back / 2, width - .06, .018, -back - .025);
    for (let i = 0; i < 3; i++) {
      rounded(cavity, i === 1 ? MAT.fabricTeal : MAT.bedSheet, (i - 1) * width * .26, y + .075, back * .55,
        width * .22, .12, .22, .012);
      block(cavity, MAT.plasticWhite, (i - 1) * width * .26, y + .075, -.075, width * .15, .035, .005);
    }
  }
  for (const x of [-width / 4, width / 4]) {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(width / 2 - .024, high - low - .035), MAT.glass);
    pane.position.set(x, (low + high) / 2, .010); cavity.add(pane);
    pane.userData.clinicalCabinetGlass = true; component(pane, '内嵌储物格 · 玻璃柜门');
    for (const side of [-1, 1]) block(cavity, MAT.aluminium, x + side * (width / 4 - .009), (low + high) / 2, .008,
      .014, high - low, .027);
    block(cavity, MAT.steel, x > 0 ? .045 : -.045, (low + high) / 2, .031, .018, .20, .035);
  }
  return cavity;
}

function nursing(group, width, low, high, back, roomLabel) {
  const node = new THREE.Group(); group.add(node);
  screen(node, 0, high - .37, -.12, width - .17, .41,
    panelMaterial('手术护理工作站', [roomLabel + '  ·  护理记录', '器械清点      已完成', '用物核对      待确认', '术中记录      工作列表'], { dark: false, color: '#276b60' }), '内嵌护理电脑 · 屏幕');
  block(node, MAT.corian, 0, 1.05, back / 2, width, .035, -back);
  rounded(node, MAT.plasticGrey, -.08, 1.078, -.13, width * .58, .016, .13, .006);
  for (let i = 0; i < 10; i++) block(node, MAT.plasticWhite, -.30 + i * .05, 1.088, -.13, .034, .003, .082);
  rounded(node, MAT.plasticGrey, width * .32, 1.084, -.13, .053, .027, .085, .014);
  block(node, MAT.plasticDark, 0, .95, back + .05, .18, .10, .07);
  return node;
}

function controlPanel(group, width, low, high, title, lightLabel) {
  const state = { operating: 18 * 60 + 32, anesthesia: 27 * 60 + 10, started: null, running: true, brightness: 1 };
  const format = value => [Math.floor(value / 3600), Math.floor(value / 60) % 60, Math.floor(value) % 60]
    .map(n => String(n).padStart(2, '0')).join(':');
  const paint = (g, w, h) => {
    g.fillStyle = '#102e38'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#204b55'; g.fillRect(0, 0, w, 88);
    g.fillStyle = '#e7f5f1'; g.font = '600 36px "PingFang SC",sans-serif'; g.fillText(title, 30, 56);
    for (const [i, label] of ['手术时间', '麻醉时间'].entries()) {
      const x = 32 + i * 490; g.fillStyle = '#a9c9c7'; g.font = '25px "PingFang SC",sans-serif'; g.fillText(label, x, 143);
      g.fillStyle = i ? '#8bc9f2' : '#82e6bb'; g.font = '600 66px monospace';
      g.fillText(format(i ? state.anesthesia : state.operating), x, 226);
    }
    g.fillStyle = '#b7cfce'; g.font = '24px "PingFang SC",sans-serif';
    g.fillText('温度 22.0°C    湿度 50%    压差 +12Pa', 32, 293);
    const names = [lightLabel, '室内照明', '净化空调', '呼叫'];
    names.forEach((label, i) => {
      const x = 26 + i * 248; g.fillStyle = '#1d4750'; g.fillRect(x, 335, 231, 135);
      g.fillStyle = '#e1efeb'; g.font = '26px "PingFang SC",sans-serif'; g.fillText(label, x + 18, 382);
      g.fillStyle = '#85ddbf'; g.font = '25px monospace'; g.fillText(i ? ['','开启','运行','待机'][i] : Math.round(state.brightness * 100) + '%', x + 18, 431);
    });
    g.fillStyle = '#9cbdbd'; g.font = '22px "PingFang SC",sans-serif'; g.fillText('计时  ' + (state.running ? '运行中' : '暂停') + '                         触控中控', 32, 530);
  };
  const map = canvasTex(1024, 576, paint);
  const material = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  const display = screen(group, 0, (low + high) / 2, -.026, width - .10, high - low - .10, material, '内嵌手术中控 · 显示屏');
  display.userData.operatingControlDisplay = true;
  return {
    state, display,
    update(seconds) {
      if (state.running && state.started !== null && seconds > state.started) {
        const dt = seconds - state.started; state.operating += dt; state.anesthesia += dt;
      }
      state.started = seconds; paint(map.image.getContext('2d'), 1024, 576); map.needsUpdate = true;
    },
    setBrightness(value) { state.brightness = value; paint(map.image.getContext('2d'), 1024, 576); map.needsUpdate = true; },
    toggleTimer() { state.running = !state.running; paint(map.image.getContext('2d'), 1024, 576); map.needsUpdate = true; },
  };
}

// A service lining sits in front of the untouched CAD wall. Its front skin
// is built around real openings: shelves/computers sit inside this cavity,
// with a solid back, reveals and flush doors rather than a decal on masonry.
export function clinicalWall({ width = 4.10, height = 3.02, depth = .47, title = '手术间 01 · 综合控制',
  roomLabel = '手术间 01', lightLabel = '无影灯', modules } = {}) {
  const g = new THREE.Group(); g.name = '洁净墙板 · 内嵌设备带';
  const finish = new THREE.MeshStandardMaterial({ color: 0xe2efea, roughness: .40 });
  const back = -depth + .022;
  block(g, MAT.plasticWhite, 0, height / 2, -depth + .009, width, height, .018);
  const openings = modules ?? [
    { x: -1.43, width: .98, low: .65, high: 2.31, kind: 'storage' },
    { x: -.24, width: .99, low: .90, high: 2.22, kind: 'nursing' },
    { x: 1.12, width: 1.45, low: 1.14, high: 2.12, kind: 'control' },
  ];
  let previous = -width / 2;
  for (const module of openings) {
    const left = module.x - module.width / 2, right = module.x + module.width / 2;
    if (left > previous) block(g, finish, (previous + left) / 2, height / 2, -.012, left - previous, height, .024);
    block(g, finish, module.x, module.low / 2, -.012, module.width, module.low, .024);
    block(g, finish, module.x, (module.high + height) / 2, -.012, module.width, height - module.high, .024);
    const recess = new THREE.Group(); recess.position.x = module.x; g.add(recess);
    for (const side of [-1, 1]) block(recess, MAT.plasticWhite, side * (module.width / 2 - .008), (module.low + module.high) / 2,
      back / 2, .016, module.high - module.low, -back);
    for (const y of [module.low, module.high]) block(recess, MAT.plasticWhite, 0, y, back / 2, module.width, .016, -back);
    if (module.kind === 'storage' || module.kind === 'catheter') glassStorage(recess, module.width, module.low, module.high, back, module.kind === 'catheter');
    if (module.kind === 'nursing') nursing(recess, module.width, module.low, module.high, back, roomLabel);
    if (module.kind === 'control') g.userData.control = controlPanel(recess, module.width, module.low, module.high, title, lightLabel);
    recess.userData.clinicalRecess = { ...module, depth }; component(recess, '内嵌设备空间 · ' + module.kind);
    previous = right;
  }
  if (previous < width / 2) block(g, finish, (previous + width / 2) / 2, height / 2, -.012, width / 2 - previous, height, .024);
  for (const x of [-width / 2, width / 2]) block(g, finish, x, height / 2, -depth / 2, .024, height, depth);
  block(g, MAT.plasticGrey, 0, .065, .012, width, .13, .024);
  g.userData.clinicalWall = { width, height, depth, openings };
  return finishEquipment(g);
}

export function warmingCabinet() {
  const g = new THREE.Group(); g.name = '医用双区保温柜';
  // Separate back, sides and partitions form two hollow chambers. The door
  // glass closes their front; no solid box hides the shelves behind it.
  block(g, MAT.plasticWhite, 0, .98, -.256, .70, 1.76, .028);
  for (const x of [-.333, .333]) block(g, MAT.plasticWhite, x, .98, 0, .034, 1.76, .54);
  for (const [y, h] of [[.13, .06], [.95, .10], [1.775, .17]])
    block(g, MAT.plasticWhite, 0, y, 0, .70, h, .54);
  for (const x of [-.27, .27]) for (const z of [-.20, .20])
    component(cylinder(g, MAT.steel, x, .055, z, .025, .11), '保温柜 · 接地支脚');
  const zones = [[.18, .89], [1.02, 1.68]];
  for (const [low, high] of zones) {
    for (const y of [low + .08, (low + high) / 2]) {
      block(g, MAT.steel, 0, y, -.005, .60, .016, .46);
      for (const x of [-.19, 0, .19]) rounded(g, MAT.bedSheet, x, y + .066, -.01, .16, .11, .26, .012);
    }
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(.58, high - low), MAT.glass);
    pane.position.set(0, (low + high) / 2, .274); g.add(pane);
    pane.userData.warmingGlass = true; component(pane, '保温柜 · 玻璃门');
    for (const x of [-.307, .307]) block(g, MAT.aluminium, x, (low + high) / 2, .273, .028, high - low + .035, .028);
    for (const y of [low - .012, high + .012]) block(g, MAT.aluminium, 0, y, .273, .64, .025, .028);
    block(g, MAT.steel, .24, (low + high) / 2, .303, .018, .22, .035);
  }
  screen(g, 0, 1.775, .276, .40, .105, panelMaterial('保温柜', ['上区 37°C   下区 40°C']), '保温柜 · 温度显示');
  g.userData.warmingCabinet = { zones, depth: .54 };
  return g;
}

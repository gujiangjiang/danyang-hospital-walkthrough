import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { canvasTex } from '../../render/materials/canvas-texture.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { component, finishEquipment } from '../../render/geometry/finish-model.js';
import { cylinder, link, rounded } from '../../render/geometry/component-primitives.js';
import { panelMaterial } from '../../render/screens/equipment-panel.js';
import { screen } from '../../models/displays/equipment-screen.js';
import { nursingWorkstation } from '../../spaces/surgery/shared/nursing-workstation.js';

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
  const localTime = () => {
    const now = new Date();
    return [now.getHours(), now.getMinutes(), now.getSeconds()].map(n => String(n).padStart(2, '0')).join(':');
  };
  const state = { currentTime: localTime(), operating: 18 * 60 + 32, anesthesia: 27 * 60 + 10,
    started: null, running: true, brightness: 1 };
  const format = value => [Math.floor(value / 3600), Math.floor(value / 60) % 60, Math.floor(value) % 60]
    .map(n => String(n).padStart(2, '0')).join(':');
  const paint = (g, w, h) => {
    g.fillStyle = '#102e38'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#204b55'; g.fillRect(0, 0, w, 88);
    g.fillStyle = '#e7f5f1'; g.font = '600 36px "PingFang SC",sans-serif'; g.fillText(title, 30, 56);
    for (const [i, label] of ['当前时间', '手术时间', '麻醉时间'].entries()) {
      const x = 32 + i * 330;
      g.fillStyle = '#a9c9c7'; g.font = '25px "PingFang SC",sans-serif'; g.fillText(label, x, 143);
      g.fillStyle = ['#e7f5f1', '#82e6bb', '#8bc9f2'][i]; g.font = '600 52px monospace';
      g.fillText([state.currentTime, format(state.operating), format(state.anesthesia)][i], x, 226);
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
  let painted;
  const repaint = (force = false) => {
    // Read the browser's wall clock on every update, independently of the two
    // elapsed timers. Re-entering a streamed room or changing system time must
    // immediately resynchronise even when surgical timing is paused.
    state.currentTime = localTime();
    const key = [state.currentTime, Math.floor(state.operating), Math.floor(state.anesthesia), state.running, state.brightness].join('|');
    if (!force && key === painted) return;
    paint(map.image.getContext('2d'), 1024, 576); map.needsUpdate = true; painted = key;
  };
  return {
    state, display,
    update(seconds) {
      if (state.running && state.started !== null && seconds > state.started) {
        const dt = seconds - state.started; state.operating += dt; state.anesthesia += dt;
      }
      state.started = seconds; repaint();
    },
    setBrightness(value) { state.brightness = value; repaint(true); },
    toggleTimer() { state.running = !state.running; repaint(true); },
  };
}

// Only the insert is modelled here. building.js cuts its aperture in the
// measured thick wall, so the back/reveals occupy the existing wall depth.
export function clinicalInset(spec, { title = '急诊手术室 · 综合控制',
  roomLabel = '手术间 01', lightLabel = '无影灯' } = {}) {
  const { width, low, high, depth, kind } = spec;
  const g = new THREE.Group(), back = -depth + .022;
  block(g, MAT.plasticWhite, 0, (low + high) / 2, -depth + .009, width, high - low, .018);
  for (const side of [-1, 1]) block(g, MAT.plasticWhite, side * (width / 2 - .008), (low + high) / 2,
    back / 2, .016, high - low, -back);
  for (const y of [low, high]) block(g, MAT.plasticWhite, 0, y, back / 2, width, .016, -back);
  if (kind === 'storage' || kind === 'catheter') glassStorage(g, width, low, high, back, kind === 'catheter');
  if (kind === 'nursing') {
    if (spec.room === 'or') nursingWorkstation(g, spec);
    else nursing(g, width, low, high, back, roomLabel);
  }
  if (kind === 'control') g.userData.control = controlPanel(g, width, low, high, title, lightLabel);
  if (kind === 'supplies' || kind === 'anesthesia') for (let i = 0; i < 3; i++) {
    const height = ((kind === 'anesthesia' ? 1.02 : high) - low) / 3, y = low + (i + .5) * height;
    rounded(g, MAT.plasticWhite, 0, y, -.014, width - .035, height - .008, .028, .006);
    block(g, MAT.steel, 0, y + .035, .014, width * .24, .018, .028);
  }
  if (kind === 'anesthesia') {
    block(g, MAT.corian, 0, 1.04, back / 2, width, .035, -back);
    for (let i = 0; i < 6; i++) rounded(g, i === 2 ? MAT.fabricTeal : MAT.plasticWhite,
      (i - 2.5) * width * .14, 1.105, back / 2, width * .10, .095, .14, .01);
  }
  g.userData.clinicalRecess = spec;
  component(g, '原厚墙内嵌 · ' + kind);
  return finishEquipment(g);
}

export function warmingCabinet({ depth = .54, inset = false } = {}) {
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
  const root = new THREE.Group(); root.add(g);
  g.scale.z = depth / .54;
  if (inset) g.position.z = -.274 * g.scale.z;
  root.userData.warmingCabinet = { zones, depth, inset };
  return root;
}

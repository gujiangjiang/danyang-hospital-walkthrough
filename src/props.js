import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MAT, canvasTex, signTexture, signMaterial } from './materials.js';
import hospitalLogoUrl from './assets/hospital-logo.jpg?inline';
export { infusionChair, ivPole } from './infusion-furniture.js';
export { benchRow, benchRowSize } from './waiting-benches.js';
export { wallClock } from './wall-clocks.js';
import { scrubStation } from './scrub-stations.js';
import { criticalCareBed } from './critical-care-bed.js';
import { finishEquipment } from './clinical-models.js';
import { finish } from './finishes.js';
import { WeakCache } from './resources.js';

const box = (w, h, d, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
};

const cyl = (r, h, mat, seg = 18, rTop = r) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, r, h, seg), mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
};

const put = (parent, mesh, x, y, z) => {
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
};

const cushion = (w, h, d, radius, material) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, radius), material);

/* ------------------------------------------------------------------ */
/* screens                                                             */
/* ------------------------------------------------------------------ */

let emrTex = null;
function emrTexture() {
  if (emrTex) return emrTex;
  emrTex = canvasTex(512, 320, (g, w, h) => {
    g.fillStyle = '#eef4f8';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#0f5f86';
    g.fillRect(0, 0, w, 34);
    g.fillStyle = '#fff';
    g.font = '600 17px "PingFang SC",sans-serif';
    g.fillText('丹阳市人民医院 · 急诊工作站', 12, 23);
    g.fillStyle = '#ffffff';
    g.fillRect(10, 44, 150, h - 54);
    g.fillStyle = '#dbe6ec';
    for (let i = 0; i < 9; i++) g.fillRect(18, 56 + i * 26, 118, 12);
    g.fillStyle = '#fff';
    g.fillRect(168, 44, w - 178, 150);
    g.fillStyle = '#2b5064';
    g.font = '600 14px "PingFang SC",sans-serif';
    g.fillText('就诊工作列表', 180, 68);
    g.fillText('丹阳市人民医院 · 演示界面', 180, 90);
    g.fillText('预检  /  挂号  /  检查', 180, 112);
    g.fillStyle = '#cfe0e8';
    for (let i = 0; i < 4; i++) g.fillRect(180, 126 + i * 16, 200 - i * 22, 8);
    g.fillStyle = '#fff';
    g.fillRect(168, 202, w - 178, 100);
    g.strokeStyle = '#2f9e7e';
    g.lineWidth = 2;
    g.beginPath();
    for (let x = 0; x < 300; x++) {
      const y = 250 + Math.sin(x * 0.22) * 6 + (x % 42 < 3 ? -16 : 0);
      x === 0 ? g.moveTo(180 + x, y) : g.lineTo(180 + x, y);
    }
    g.stroke();
    g.fillStyle = '#0f5f86';
    g.font = '600 12px monospace';
    g.fillText('HR 88   SpO2 97%   NIBP 132/84', 180, 292);
  }, { repeat: [1, 1] });
  return emrTex;
}

const imagingTex = new Map();
function imagingTexture(modality) {
  if (imagingTex.has(modality)) return imagingTex.get(modality);
  const title = modality === 'CT' ? 'CT 扫描控制' : 'DR 摄影控制';
  const tex = canvasTex(512, 320, (g, w, h) => {
    g.fillStyle = '#101b26'; g.fillRect(0, 0, w, h);
    g.fillStyle = modality === 'CT' ? '#17647b' : '#75623e'; g.fillRect(0, 0, w, 38);
    g.fillStyle = '#f3f7f8'; g.font = '600 19px "PingFang SC",sans-serif'; g.fillText(title, 18, 26);
    g.fillStyle = '#1b2a36'; g.fillRect(15, 52, 145, 205);
    g.fillStyle = '#243c4b';
    for (let i = 0; i < 6; i++) g.fillRect(25, 67 + i * 29, 122, 13);
    g.fillStyle = '#e5ebee'; g.fillRect(174, 52, 323, 205);
    g.fillStyle = modality === 'CT' ? '#152936' : '#202a2c'; g.fillRect(185, 63, 301, 183);
    if (modality === 'CT') {
      g.strokeStyle = '#74c7cf'; g.lineWidth = 5;
      for (const radius of [38, 58, 78]) { g.beginPath(); g.arc(335, 154, radius, 0, Math.PI * 2); g.stroke(); }
      g.fillStyle = '#e7f0f2'; g.font = '500 15px monospace'; g.fillText('AXIAL  ·  120 kV', 202, 227);
    } else {
      g.fillStyle = '#cbd4d4'; g.fillRect(285, 83, 99, 143);
      g.fillStyle = '#53666a'; g.fillRect(299, 96, 71, 117);
      g.strokeStyle = '#d8a84e'; g.lineWidth = 4; g.strokeRect(263, 75, 143, 160);
      g.fillStyle = '#e7f0f2'; g.font = '500 15px monospace'; g.fillText('EXPOSURE  ·  READY', 202, 227);
    }
    g.fillStyle = '#d7e1e4'; g.font = '500 15px monospace';
    g.fillText(modality === 'CT' ? 'GANTRY / TABLE' : 'TUBE / DETECTOR', 18, 286);
    g.fillStyle = '#75d2a1'; g.fillText('SYSTEM READY', 352, 286);
  }, { repeat: [1, 1] });
  imagingTex.set(modality, tex);
  return tex;
}

let pharmacyTex;
function pharmacyTexture() {
  if (pharmacyTex) return pharmacyTex;
  pharmacyTex = canvasTex(512, 320, (g, w, h) => {
    g.fillStyle = '#eef4f1'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#27776a'; g.fillRect(0, 0, w, 42);
    g.fillStyle = '#fff'; g.font = '600 21px "PingFang SC",sans-serif';
    g.fillText('急诊药房 · 调剂发药', 18, 29);
    for (const [i, title] of ['处方审核', '药品核对', '发药确认'].entries()) {
      g.fillStyle = '#fff'; g.fillRect(16, 57 + i * 71, 480, 61);
      g.fillStyle = '#27584d'; g.font = '600 18px "PingFang SC",sans-serif';
      g.fillText(title, 29, 81 + i * 71);
      g.fillStyle = '#b6d1c5'; g.fillRect(30, 91 + i * 71, 260 - i * 35, 9);
      g.fillStyle = '#27776a'; g.fillRect(421, 75 + i * 71, 52, 24);
    }
    g.fillStyle = '#526e65'; g.font = '15px "PingFang SC",sans-serif';
    g.fillText('演示界面 · 无真实处方或患者信息', 18, 303);
  });
  return pharmacyTex;
}

let vitalsTex = null;
function vitalsTexture() {
  if (vitalsTex) return vitalsTex;
  vitalsTex = canvasTex(512, 320, (g, w, h) => {
    g.fillStyle = '#07131a';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#123c4a';
    g.lineWidth = 1;
    for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.strokeStyle = '#39e07a';
    g.lineWidth = 3;
    g.beginPath();
    for (let x = 0; x < w; x++) {
      const t = x % 128;
      let y = 96;
      if (t > 44 && t < 54) y = 96 - (t - 44) * 3.4;
      else if (t >= 54 && t < 60) y = 60 + (t - 54) * 7;
      else if (t >= 60 && t < 66) y = 102 + (t - 60) * 1.4;
      x === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
    }
    g.stroke();
    g.fillStyle = '#7bff9e';
    g.font = '700 46px monospace';
    g.fillText('88', 348, 62);
    g.fillStyle = '#63d6ff';
    g.font = '700 36px monospace';
    g.fillText('97', 348, 130);
    g.fillStyle = '#ffd166';
    g.font = '700 26px monospace';
    g.fillText('132/84', 330, 178);
    g.fillStyle = '#8fa9b6';
    g.font = '600 18px "PingFang SC",sans-serif';
    g.fillText('心电  II', 16, 250);
    g.fillText('血氧  98', 200, 250);
    g.fillText('无创血压', 330, 250);
    g.strokeStyle = '#63d6ff';
    g.lineWidth = 3;
    g.beginPath();
    for (let x = 0; x < 300; x++) {
      const y = 292 + Math.sin(x * 0.2) * 6;
      x === 0 ? g.moveTo(16 + x, y) : g.lineTo(16 + x, y);
    }
    g.stroke();
  }, { repeat: [1, 1] });
  return vitalsTex;
}

export function updateBedsideDisplay(seconds) {
  if (!vitalsTex) return;
  const g = vitalsTex.image.getContext('2d');
  g.fillStyle = '#07131a';
  g.fillRect(0, 55, 325, 75);
  g.strokeStyle = '#12313d';
  g.lineWidth = 1;
  g.beginPath();
  for (let x = 32; x <= 320; x += 32) { g.moveTo(x, 55); g.lineTo(x, 129); }
  for (const y of [64, 96, 128]) { g.moveTo(0, y); g.lineTo(325, y); }
  g.stroke();
  g.strokeStyle = '#56ec94';
  g.lineWidth = 2.5;
  g.beginPath();
  for (let x = 0; x < 325; x++) {
    const t = (x + seconds * 84) % 104;
    const y = 97 + 11 * Math.exp(-((t - 31) ** 2) / 6) - 24 * Math.exp(-((t - 36) ** 2) / 8)
      + 10 * Math.exp(-((t - 42) ** 2) / 5) - 4.8 * Math.exp(-((t - 63) ** 2) / 42);
    if (x === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke();
  vitalsTex.needsUpdate = true;
}

const screenMaterials = new WeakMap();
function scrMat(tex, glow = 1) {
  if (!screenMaterials.has(tex)) screenMaterials.set(tex, new Map());
  const levels = screenMaterials.get(tex);
  if (!levels.has(glow)) levels.set(glow, new THREE.MeshStandardMaterial({
    map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: glow, roughness: .22,
  }));
  return levels.get(glow);
}

/* ------------------------------------------------------------------ */
/* office / reception                                                  */
/* ------------------------------------------------------------------ */

export function computer({ scale = 1, modality = '', pharmacy = false } = {}) {
  const g = new THREE.Group();
  g.userData.desktopComputer = true;
  if (modality) g.name = `${modality} 影像控制电脑`;
  const m = scrMat(pharmacy ? pharmacyTexture() : modality ? imagingTexture(modality) : emrTexture(), 0.8);
  const panelWidth = .52, panelHeight = .32, panelY = .32;
  const bezel = .015, rearZ = -.0355, frontZ = .015;
  const panelZ = frontZ - .0025, backplateZ = panelZ - .001;
  const caseWidth = panelWidth + 2 * bezel, caseHeight = panelHeight + 2 * bezel;
  // Keep the replaceable image on one front surface, seated inside the bezel.
  put(g, new THREE.Mesh(new THREE.PlaneGeometry(panelWidth, panelHeight), m), 0, panelY, panelZ);
  put(g, box(caseWidth, caseHeight, backplateZ - rearZ, MAT.plasticDark), 0, panelY, (rearZ + backplateZ) / 2);
  const rimDepth = frontZ - backplateZ, rimZ = (frontZ + backplateZ) / 2;
  for (const side of [-1, 1]) {
    put(g, box(bezel, caseHeight, rimDepth, MAT.plasticDark), side * (panelWidth + bezel) / 2, panelY, rimZ);
    put(g, box(panelWidth, bezel, rimDepth, MAT.plasticDark), 0, panelY + side * (panelHeight + bezel) / 2, rimZ);
  }
  const neck = box(0.05, 0.16, 0.05, MAT.plasticDark);
  put(g, neck, 0, 0.12, -0.04);
  put(g, box(0.26, 0.02, 0.16, MAT.plasticDark), 0, 0.04, -0.02);
  const part = (name, role, build, x, y, z) => {
    const item = new THREE.Group(); item.name = name;
    item.userData.computerPeripheral = role; build(item);
    put(g, finishEquipment(item), x, y, z);
    return item;
  };
  part('紧凑型电脑主机', 'host', item => {
    put(item, box(.142, .004, .142, MAT.rubber), 0, .002, 0);
    put(item, cushion(.170, .038, .170, .008, MAT.aluminium), 0, .023, 0);
    put(item, cushion(.166, .002, .166, .001, MAT.plasticGrey), 0, .043, 0);
    for (const x of [-.038, -.010]) put(item, box(.018, .006, .002, MAT.plasticDark), x, .024, .085);
    put(item, box(.004, .003, .002, MAT.ledGreen), .055, .024, .085);
    for (let i = 0; i < 7; i++) put(item, box(.002, .004, .034, MAT.plasticDark), -.085, .018, (i - 3) * .010);
  }, -.225, 0, -.060);
  part('平底薄型键盘', 'keyboard', item => {
    put(item, cushion(.420, .012, .135, .005, MAT.plasticGrey), 0, .006, 0);
    for (let row = 0; row < 4; row++) for (let col = 0; col < 15; col++)
      put(item, box(.022, .003, .019, MAT.plasticWhite), (col - 7) * .026, .0135, -.047 + row * .023);
    for (const x of [-.182, -.156, -.130, .130, .156, .182])
      put(item, box(.022, .003, .019, MAT.plasticWhite), x, .0135, .045);
    put(item, box(.222, .003, .019, MAT.plasticWhite), 0, .0135, .045);
  }, 0, 0, .190);
  part('深灰鼠标垫', 'mousepad', item => {
    put(item, cushion(.174, .003, .196, .001, MAT.fabricBlue), 0, .0015, 0);
    put(item, cushion(.166, .001, .188, .0004, MAT.rubber), 0, .0035, 0);
  }, .310, 0, .181);
  part('浅色双键滚轮鼠标', 'mouse', item => {
    const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), MAT.plasticWhite);
    shell.scale.set(.030, .019, .049); put(item, shell, 0, .019, 0);
    put(item, box(.0012, .002, .030, MAT.plasticDark), 0, .035, -.019);
    const wheel = cyl(.004, .010, MAT.rubber, 12); wheel.rotation.z = Math.PI / 2;
    put(item, wheel, 0, .038, -.015);
  }, .310, .004, .181);
  g.scale.setScalar(scale);
  return finishEquipment(g);
}

// Same base, left-hand receiver and display as the original cashier telephone.
export function deskPhone({ id = '' } = {}) {
  const g = new THREE.Group(); g.name = '固定电话机'; g.userData.deskPhone = { id };
  put(g, box(.16, .038, .18, MAT.plasticDark), 0, .019, 0);
  put(g, box(.042, .048, .19, MAT.plasticDark), -.047, .042, 0);
  put(g, box(.068, .013, .043, MAT.screen), .021, .039, -.045);
  for (let row = 0; row < 4; row++) for (let col = 0; col < 3; col++)
    put(g, box(.012, .005, .013, MAT.plasticGrey), .021 + (col - 1) * .019, .0405, -.005 + row * .020);
  return finishEquipment(g);
}

export function multifunctionPrinter({ id = 'shared-office', placement = 'cabinet' } = {}) {
  const g = new THREE.Group();
  g.name = '共用打印复印一体机';
  g.userData.desktopPrinter = { id, placement };
  put(g, box(.52, .22, .34, MAT.plasticWhite), 0, .11, 0);
  put(g, box(.53, .045, .35, MAT.plasticGrey), 0, .245, 0);
  put(g, box(.48, .035, .30, MAT.plasticWhite), 0, .285, -.015);
  put(g, box(.36, .035, .015, MAT.plasticDark), -.035, .15, .176);
  put(g, box(.34, .008, .105, MAT.plasticWhite), -.035, .14, .13);
  put(g, box(.40, .007, .012, MAT.plasticGrey), 0, .064, .174);
  put(g, box(.09, .012, .065, MAT.screen), .17, .276, .106);
  for (const x of [.14, .17, .20]) put(g, box(.012, .006, .012, MAT.plasticDark), x, .278, .151);
  return finishEquipment(g);
}

export function desk({ w = 1.5, d = 0.72, h = 0.75, mat = MAT.laminate, drawers = true } = {}) {
  const g = new THREE.Group();
  put(g, box(w, 0.045, d, mat), 0, h - 0.02, 0);
  put(g, box(w - 0.1, 0.5, 0.02, mat), 0, h - 0.28, -d / 2 + 0.06);
  const legMat = MAT.darkMetal;
  for (const sx of [-1, 1]) {
    put(g, box(0.05, h - 0.04, 0.05, legMat), sx * (w / 2 - 0.08), (h - 0.04) / 2, d / 2 - 0.08);
    put(g, box(0.05, h - 0.04, 0.05, legMat), sx * (w / 2 - 0.08), (h - 0.04) / 2, -d / 2 + 0.08);
  }
  if (drawers) {
    const cab = box(0.4, h - 0.14, d - 0.1, mat);
    put(g, cab, w / 2 - 0.28, (h - 0.14) / 2, 0);
    for (let i = 0; i < 3; i++) {
      put(g, box(0.34, 0.02, 0.02, MAT.darkMetal), w / 2 - 0.28, 0.24 + i * 0.19, d / 2 - 0.14);
    }
  }
  return g;
}

export function officeChair({ color = MAT.fabricBlue } = {}) {
  const g = new THREE.Group();
  put(g, box(0.48, 0.09, 0.46, color), 0, 0.46, 0);
  const back = box(0.46, 0.52, 0.08, color);
  back.position.set(0, 0.78, -0.2);
  back.rotation.x = -0.12;
  g.add(back);
  put(g, cyl(0.028, 0.34, MAT.darkMetal, 12), 0, 0.28, 0);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leg = box(0.28, 0.03, 0.05, MAT.darkMetal);
    leg.position.set(Math.cos(a) * 0.16, 0.09, Math.sin(a) * 0.16);
    leg.rotation.y = -a;
    g.add(leg);
    const wheel = cyl(0.032, 0.03, MAT.rubber, 8);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(Math.cos(a) * 0.3, 0.032, Math.sin(a) * 0.3);
    g.add(wheel);
  }
  for (const s of [-1, 1]) {
    put(g, box(0.05, 0.02, 0.26, MAT.plasticDark), s * 0.25, 0.62, 0.02);
    put(g, box(0.03, 0.16, 0.03, MAT.plasticDark), s * 0.25, 0.54, 0.08);
  }
  return g;
}

export function sideChair({ color = MAT.fabricTeal } = {}) {
  const g = new THREE.Group();
  put(g, box(0.46, 0.06, 0.44, color), 0, 0.44, 0);
  put(g, box(0.46, 0.44, 0.06, color), 0, 0.66, -0.19);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    put(g, box(0.035, 0.44, 0.035, MAT.darkMetal), sx * 0.19, 0.22, sz * 0.17);
  }
  return g;
}

export function roundStool() {
  const g = new THREE.Group();
  put(g, cyl(.175, .06, MAT.fabricTeal, 24), 0, .45, 0);
  for (const x of [-.092, .092]) for (const z of [-.092, .092]) {
    put(g, cyl(.014, .42, MAT.steel, 12), x, .21, z);
  }
  return g;
}

export function receptionCounter(w = 4, { h = 1.1, sign = '挂号收费' } = {}) {
  const g = new THREE.Group();
  put(g, box(w, h, 0.62, MAT.corian), 0, h / 2, 0);
  put(g, box(w, 0.05, 0.68, MAT.woodDark), 0, h + 0.02, 0);
  put(g, box(w, 0.3, 0.05, MAT.wood), 0, h - 0.28, 0.31);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.3), signMaterial(sign, '', {
    w: 512, h: 96, bg: '#0f5f86', fg: '#ffffff', accent: '#0f5f86',
  }));
  plate.position.set(0, h + 0.28, -0.2);
  plate.rotation.y = Math.PI;
  g.add(plate);
  for (let i = 0; i < Math.floor(w / 1.6); i++) {
    const pc = computer({ scale: 0.95 });
    pc.position.set(-w / 2 + 0.9 + i * 1.6, h + 0.04, 0.05);
    pc.rotation.y = Math.PI;
    g.add(pc);
  }
  return g;
}

export function nurseStation(w = 4.2, name = '护士站') {
  const g = new THREE.Group();
  put(g, box(w, 1.08, 0.75, MAT.corianBlue), 0, 0.54, 0);
  put(g, box(w + 0.25, 0.06, 0.9, MAT.corian), 0, 1.11, 0);
  put(g, box(w, 0.12, 0.06, MAT.blueAccent), 0, 0.9, 0.38);
  // low return counter
  put(g, box(1.4, 0.72, 0.6, MAT.corianBlue), -w / 2 - 0.7, 0.36, 0.2);
  put(g, box(1.6, 0.05, 0.8, MAT.corian), -w / 2 - 0.7, 0.75, 0.2);
  for (let i = 0; i < Math.max(1, Math.round(w / 1.7)); i++) {
    const pc = computer();
    pc.position.set(-w / 2 + 0.85 + i * 1.7, 1.17, -0.1);
    pc.rotation.y = Math.PI;
    g.add(pc);
    const ch = officeChair();
    ch.position.set(-w / 2 + 0.85 + i * 1.7, 0, 0.75);
    ch.rotation.y = Math.PI;
    g.add(ch);
  }
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.26), signMaterial(name, '', {
    w: 512, h: 96, bg: '#0f5f86', fg: '#ffffff',
  }));
  plate.position.set(0, 0.8, 0.395);
  g.add(plate);
  // printer + files
  put(g, box(0.4, 0.24, 0.35, MAT.plasticGrey), w / 2 - 0.3, 1.23, -0.05);
  const files = box(0.3, 0.08, 0.22, MAT.laminate);
  put(g, files, -w / 2 + 1.2, 1.19, -0.28);
  return g;
}

export function cabinet({ w = 0.9, h = 1.85, d = 0.42, mat = MAT.laminate, doors = 2 } = {}) {
  const g = new THREE.Group();
  put(g, box(w, h, d, mat), 0, h / 2, 0);
  for (let i = 0; i < doors; i++) {
    const dw = w / doors - 0.02;
    put(g, box(dw, h - 0.06, 0.02, mat), -w / 2 + dw / 2 + 0.01 + i * (w / doors), h / 2, d / 2 + 0.01);
    put(g, box(0.02, 0.16, 0.03, MAT.darkMetal), -w / 2 + dw / 2 + 0.01 + i * (w / doors) + (i ? -dw / 2 + 0.04 : dw / 2 - 0.04), h / 2, d / 2 + 0.03);
  }
  return g;
}

export function staffWardrobe(width, height, depth) {
  const g = new THREE.Group();
  const plinth = height > 2 ? .07 : 0;
  const upper = height > 2 ? .45 : 0;
  const split = height - upper;
  const face = depth / 2 - .015;
  g.userData.staffWardrobe = { width, height, depth };
  put(g, box(width, height - plinth, depth - .027, MAT.wardrobeShell), 0, (height + plinth) / 2, -.0135);
  if (plinth) put(g, box(width - .04, plinth, depth - .06, MAT.wardrobePlinth), 0, plinth / 2, -.03);
  const count = Math.ceil(width / .58);
  const bay = width / count;
  for (let i = 0; i < count; i++) {
    const x = -width / 2 + (i + .5) * bay;
    put(g, box(bay - .005, split - plinth - .008, .024, MAT.wardrobeDoor), x, (plinth + split) / 2, face);
    if (upper) put(g, box(bay - .005, upper - .008, .024, MAT.wardrobeUpper), x, split + upper / 2, face);
    put(g, box(.014, .16, .012, MAT.aluminium), x + bay / 2 - .055,
      plinth + (split - plinth) * .43, depth / 2 - .006);
  }
  return g;
}

export function instrumentWorkCabinet() {
  const g = new THREE.Group();
  g.name = '玻璃器械操作柜';
  const w = 1.60, d = .60, upperDepth = .32, h = 2.64;
  g.userData.instrumentCabinet = { width: w, lowerDepth: d, upperDepth, worktop: .92, height: h };
  const shell = MAT.plasticWhite;
  // Open carcasses rather than an opaque wardrobe block: supplies remain
  // visible through framed glass doors both above and below the counter.
  put(g, box(w, .08, d, MAT.aluminium), 0, .06, 0);
  put(g, box(w - .06, .025, d - .06, MAT.plasticDark), 0, .0125, 0);
  for (const side of [-1, 1]) {
    put(g, box(.025, .80, d, shell), side * (w / 2 - .0125), .50, 0);
    put(g, box(.025, h - 1.30, upperDepth, shell), side * (w / 2 - .0125), (h + 1.30) / 2, -.14);
  }
  put(g, box(w, .80, .025, shell), 0, .50, -.2875);
  put(g, box(w, h - .95, .025, shell), 0, (h + .95) / 2, -.2875);
  put(g, box(w + .025, .045, d + .025, MAT.corian), 0, .92, 0);
  for (const y of [.12, .39, .62]) put(g, box(w - .04, .024, d - .04, shell), 0, y, 0);
  for (const y of [1.30, 1.73, 2.16, h]) put(g, box(w, .025, upperDepth, shell), 0, y, -.14);
  for (const y of [.70, .83]) for (const side of [-1, 1]) {
    put(g, box(w / 2 - .035, .11, .035, shell), side * w / 4, y, .295);
    put(g, box(.17, .018, .025, MAT.chrome), side * w / 4, y, .322);
  }
  const glassDoor = (x, bottom, top, z) => {
    const width = w / 2 - .045;
    put(g, box(width, top - bottom, .012, MAT.glass), x, (bottom + top) / 2, z);
    for (const side of [-1, 1]) {
      put(g, box(.023, top - bottom, .027, MAT.aluminium), x + side * width / 2, (bottom + top) / 2, z);
      put(g, box(width + .023, .023, .027, MAT.aluminium), x, side < 0 ? bottom : top, z);
    }
    put(g, box(.018, .14, .035, MAT.chrome), x - Math.sign(x) * (width / 2 - .065), (bottom + top) / 2, z + .027);
  };
  for (const side of [-1, 1]) {
    glassDoor(side * w / 4, .14, .59, .304);
    glassDoor(side * w / 4, 1.33, h - .035, .026);
  }
  for (const y of [.14, .41, 1.33, 1.76, 2.19]) {
    for (let i = 0; i < 5; i++) {
      const x = -.60 + i * .30;
      put(g, box(.21, .12, .20, i % 2 ? MAT.bedSheet : MAT.plasticGrey), x, y + .075, -.12);
      put(g, box(.12, .028, .008, MAT.blueAccent), x, y + .08, -.016);
    }
  }
  // A clear work surface with a small tray at one end leaves usable landing
  // space between the deeper base and the shallower upper glass cabinet.
  put(g, box(.30, .025, .20, MAT.aluminium), -.53, .956, .18);
  return g;
}

export function shelving({ w = 1.2, h = 1.9, d = 0.5, levels = 4 } = {}) {
  const g = new THREE.Group();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    put(g, box(0.05, h, 0.05, MAT.aluminium), sx * (w / 2 - 0.03), h / 2, sz * (d / 2 - 0.03));
  }
  for (let i = 0; i < levels; i++) {
    const y = 0.15 + (i * (h - 0.2)) / (levels - 1);
    put(g, box(w, 0.03, d, MAT.aluminium), 0, y, 0);
    for (let k = 0; k < 3; k++) {
      if (Math.random() < 0.7) {
        const bw = 0.22 + Math.random() * 0.12;
        put(g, box(bw, 0.2, d - 0.14, MAT.laminate), -w / 2 + 0.2 + k * 0.38 + Math.random() * 0.05, y + 0.11, 0);
      }
    }
  }
  return g;
}

export function lockers(n = 4, { h = 1.9 } = {}) {
  const g = new THREE.Group();
  g.userData.lockerBank = { compartments: n, front: [0, 0, 1] };
  const w = 0.42;
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * w;
    put(g, box(w - 0.02, h, 0.45, MAT.laminate), x, h / 2, 0);
    put(g, box(w - 0.06, 0.34, 0.02, MAT.plasticGrey), x, h - 0.3, 0.235);
    put(g, box(0.03, 0.09, 0.03, MAT.darkMetal), x + w / 2 - 0.08, h / 2, 0.24);
    for (let v = 0; v < 3; v++) {
      put(g, box(0.02, 0.02, 0.02, MAT.darkMetal), x, h - 0.42 - v * 0.05, 0.24);
    }
  }
  put(g, box(n * w, 0.05, 0.5, MAT.aluminium), 0, h + 0.02, 0);
  return g;
}

/* ------------------------------------------------------------------ */
/* patient care                                                        */
/* ------------------------------------------------------------------ */

export function hospitalBed({ icu = false, blanket = true } = {}) {
  if (icu) return criticalCareBed();
  const g = new THREE.Group();
  // frame
  put(g, box(0.95, 0.12, 2.05, MAT.plasticGrey), 0, 0.45, 0);
  put(g, cushion(.9, .165, 1.95, .064, MAT.bedSheet), 0, .57, 0);
  put(g, cushion(.47, .12, .32, .055, MAT.bedSheet), 0, .68, -.72);
  if (blanket) {
    const bl = cushion(.92, .094, 1.15, .039, MAT.blanket);
    put(g, bl, 0, 0.63, 0.36);
    const fold = cushion(.92, .092, .16, .038, MAT.bedSheet);
    put(g, fold, 0, 0.665, -0.23);
  }
  // head & foot boards
  put(g, cushion(.98, .42, .072, .035, MAT.plasticWhite), 0, .78, -1.04);
  put(g, cushion(.98, .36, .072, .035, MAT.plasticWhite), 0, .75, 1.04);
  // side rails
  for (const s of [-1, 1]) {
    const rail = new THREE.Group();
    rail.add(box(0.04, 0.04, 1.0, MAT.aluminium));
    rail.children[0].position.y = 0.83;
    for (let i = 0; i < 3; i++) {
      const v = box(0.03, 0.3, 0.03, MAT.aluminium);
      v.position.set(0, 0.68, -0.4 + i * 0.4);
      rail.add(v);
    }
    rail.position.set(s * 0.49, 0, 0.05);
    g.add(rail);
  }
  // base + wheels
  put(g, box(0.8, 0.08, 1.5, MAT.darkMetal), 0, 0.18, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    put(g, cyl(0.3, 0.045, MAT.darkMetal, 10), sx * 0.22, 0.3, sz * 0.3).rotation.z = 0.4;
    const wheel = cyl(0.06, 0.04, MAT.rubber, 10);
    wheel.rotation.z = Math.PI / 2;
    put(g, wheel, sx * 0.42, 0.06, sz * 0.7);
  }
  return g;
}

export function stretcher() {
  const g = new THREE.Group();
  put(g, box(0.72, 0.09, 1.95, MAT.plasticWhite), 0, 0.72, 0);
  put(g, box(0.7, 0.1, 1.85, MAT.bedSheet), 0, 0.8, 0);
  put(g, box(0.72, 0.04, 0.42, MAT.bedSheet), 0, 0.88, -0.72);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      put(g, box(0.035, 0.26, 0.035, MAT.chrome), s * 0.35, 1.0, -0.6 + i * 0.6);
    }
    put(g, cyl(0.022, 1.3, MAT.chrome, 10), s * 0.36, 1.06, 0).rotation.x = Math.PI / 2;
  }
  put(g, box(0.6, 0.1, 0.5, MAT.aluminium), 0, 0.52, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    put(g, box(0.04, 0.42, 0.04, MAT.chrome), sx * 0.3, 0.32, sz * 0.62);
    const w = cyl(0.07, 0.035, MAT.rubber, 10);
    w.rotation.z = Math.PI / 2;
    put(g, w, sx * 0.32, 0.07, sz * 0.62);
  }
  return g;
}

export function examBed({ width = .68, length = 1.90 } = {}) {
  const g = new THREE.Group();
  put(g, box(0.68, 0.1, 1.9, MAT.plasticWhite), 0, 0.68, 0);
  put(g, box(0.66, 0.12, 1.86, MAT.bedSheet), 0, 0.79, 0);
  put(g, box(0.4, 0.08, 0.26, MAT.bedSheet), 0, 0.87, -0.6);
  put(g, box(0.62, 0.06, 0.4, MAT.blanket), 0, 0.85, 0.55);
  for (const s of [-1, 1]) {
    put(g, box(0.04, 0.62, 0.04, MAT.chrome), s * 0.3, 0.34, -0.7);
    put(g, box(0.04, 0.62, 0.04, MAT.chrome), s * 0.3, 0.34, 0.7);
    for (const z of [-.7, .7]) put(g, box(.05, .035, .05, MAT.rubber), s * .3, .0175, z);
  }
  put(g, box(0.6, 0.05, 0.06, MAT.chrome), 0, 0.18, 0);
  g.scale.set(width / .68, 1, length / 1.90);
  return g;
}

// Rounded, tapered upholstery with a broad top and a closed underside. Each
// profile is [longitudinal position, half width, half thickness], in metres.
function dentalPad(profiles, material) {
  const vertices = [], uv = [], indices = [], sides = 24;
  for (const [row, [z, width, thickness]] of profiles.entries()) for (let i = 0; i <= sides; i++) {
    const angle = i / sides * Math.PI * 2, sin = Math.sin(angle);
    vertices.push(width * Math.cos(angle), Math.sign(sin) * Math.abs(sin) ** .65 * thickness, z);
    uv.push(i / sides, row / (profiles.length - 1));
  }
  for (let row = 0; row < profiles.length - 1; row++) for (let i = 0; i < sides; i++) {
    const a = row * (sides + 1) + i, b = a + sides + 1;
    indices.push(a, a + 1, b, a + 1, b + 1, b);
  }
  for (const end of [0, profiles.length - 1]) {
    const centre = vertices.length / 3;
    vertices.push(0, 0, profiles[end][0]);
    uv.push(.5, end / (profiles.length - 1));
    for (let i = 0; i < sides; i++) {
      const a = end * (sides + 1) + i;
      indices.push(...(end ? [centre, a, a + 1] : [centre, a + 1, a]));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

let dentalTex;
function dentalTexture() {
  if (dentalTex) return dentalTex;
  dentalTex = canvasTex(512, 320, (ctx, w, h) => {
    ctx.fillStyle = '#edf6f8'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#185273'; ctx.fillRect(0, 0, w, 46);
    ctx.fillStyle = '#fff'; ctx.font = '600 23px "PingFang SC",sans-serif';
    ctx.fillText('口腔检查 · 牙位示意', 20, 32);
    for (const side of [-1, 1]) for (let i = 0; i < 14; i++) {
      const angle = (i / 13 - .5) * Math.PI * .85;
      const x = w / 2 + Math.sin(angle) * 174, y = 172 + side * Math.cos(angle) * 72;
      ctx.save(); ctx.translate(x, y); ctx.rotate(-side * angle);
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#78a6bb'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(-12, -16, 24, 32, 7); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    ctx.fillStyle = '#38708b'; ctx.font = '18px "PingFang SC",sans-serif';
    ctx.fillText('综合治疗单元', 191, 180);
    ctx.fillStyle = '#6194a5'; ctx.fillRect(26, 286, 460, 3);
  });
  return dentalTex;
}

export function dentalChair() {
  const g = new THREE.Group();
  const blue = new THREE.MeshStandardMaterial({ color: 0x103f66, roughness: .40 });
  const insert = new THREE.MeshStandardMaterial({ color: 0x195579, roughness: .46 });
  const hoseMat = new THREE.MeshStandardMaterial({ color: 0x8b969c, roughness: .60 });
  const tube = (parent, points, radius, material) => {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, radius, 8), material);
    mesh.castShadow = true; parent.add(mesh);
  };
  const link = (a, b, radius = .035, material = MAT.plasticWhite) => {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), delta = to.clone().sub(from);
    const mesh = cyl(radius, delta.length(), material, 16);
    mesh.position.copy(from.add(to).multiplyScalar(.5));
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
    g.add(mesh);
  };
  // Low, stable plinth and a shrouded lift, rather than four chair legs.
  put(g, cushion(.69, .10, 1.15, .045, MAT.plasticGrey), 0, .075, .22);
  put(g, box(.61, .03, 1.07, MAT.rubber), 0, .015, .22);
  put(g, cushion(.64, .27, .70, .11, MAT.plasticWhite), 0, .24, .37);
  link([0, .28, .36], [0, .55, -.14], .13);
  put(g, cyl(.105, .31, MAT.steel, 20), 0, .47, -.12);
  put(g, cushion(.57, .13, .53, .05, MAT.plasticWhite), 0, .64, .02);

  const back = new THREE.Group();
  const backProfile = [[-.39, .15, .015], [-.35, .275, .055], [-.23, .33, .070],
    [.12, .285, .075], [.32, .225, .055], [.39, .16, .015]];
  put(back, dentalPad(backProfile.map(([z, w, h]) => [z, w + .018, h * .80]), MAT.plasticWhite), 0, -.075, 0);
  back.add(dentalPad(backProfile, blue));
  put(back, dentalPad([[-.29, .14, .008], [-.23, .22, .025], [.12, .19, .028], [.29, .12, .008]], insert), 0, .062, 0);
  back.rotation.x = .64;
  put(g, back, 0, .99, -.46);
  link([0, 1.21, -.76], [0, 1.32, -.88], .023, MAT.chrome);
  const head = put(g, cushion(.32, .12, .24, .052, blue), 0, 1.32, -.88);
  head.rotation.x = .60;
  put(g, dentalPad([[-.27, .18, .015], [-.22, .29, .065], [.17, .32, .070], [.29, .24, .025]], blue), 0, .745, .02);
  const leg = new THREE.Group();
  const legProfile = [[-.36, .25, .020], [-.30, .315, .065], [.21, .26, .065], [.33, .21, .048], [.38, .12, .015]];
  put(leg, dentalPad(legProfile, MAT.plasticWhite), 0, -.065, 0);
  leg.add(dentalPad(legProfile, blue));
  put(leg, dentalPad([[-.30, .17, .008], [-.23, .235, .023], [.25, .18, .022], [.32, .10, .008]], insert), 0, .057, 0);
  leg.rotation.x = .24;
  put(g, leg, 0, .65, .62);
  for (const side of [-1, 1]) {
    tube(g, [[side * .30, .66, -.20], [side * .39, .79, -.12], [side * .39, .87, .20]], .023, MAT.plasticWhite);
    tube(g, [[side * .39, .84, -.17], [side * .40, .91, -.05], [side * .39, .90, .28]], .032, MAT.plasticDark);
  }

  // Both side units share the plinth; every cantilever has a visible support.
  put(g, cushion(.80, .13, .23, .045, MAT.plasticWhite), .14, .34, -.28);
  put(g, cushion(.32, .67, .40, .065, MAT.plasticWhite), .59, .57, -.28);
  washBowl(g, .59, .94, -.28, .17);
  tube(g, [[.70, .94, -.40], [.70, 1.17, -.40], [.60, 1.19, -.37], [.58, 1.10, -.32]], .012, MAT.chrome);
  link([.59, .81, -.48], [.59, 1.91, -.48], .037);
  for (const [a, b] of [
    [[.59, 1.91, -.48], [.64, 2.12, -.65]],
    [[.64, 2.12, -.65], [.12, 2.16, -.76]],
    [[.12, 2.16, -.76], [.02, 1.88, -.59]],
  ]) {
    link(a, b, .034);
    put(g, new THREE.Mesh(new THREE.SphereGeometry(.050, 16, 10), MAT.plasticGrey), ...a);
  }
  const lamp = new THREE.Group();
  put(lamp, cushion(.38, .12, .18, .045, MAT.plasticWhite), 0, 0, 0);
  for (const side of [-1, 1]) {
    put(lamp, cushion(.125, .015, .12, .025, MAT.lightWarm), side * .088, -.064, 0);
    tube(lamp, [[side * .17, .02, 0], [side * .23, -.035, .025], [side * .21, -.11, .065]], .012, MAT.plasticGrey);
  }
  lamp.rotation.x = .38;
  put(g, lamp, .02, 1.82, -.55);
  link([.59, 1.46, -.48], [.54, 1.46, -.39], .023);
  const monitor = put(g, new THREE.Group(), .54, 1.47, -.35);
  monitor.add(cushion(.43, .30, .065, .022, MAT.plasticWhite));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(.365, .23), scrMat(dentalTexture(), .8));
  put(monitor, screen, 0, .012, .036);
  put(monitor, box(.045, .009, .005, MAT.plasticDark), 0, -.126, .035);

  link([0, .38, -.10], [-.58, .38, -.10], .048);
  link([-.58, .38, -.10], [-.58, .91, -.10], .032);
  tube(g, [[-.58, .90, -.10], [-.67, .94, -.02], [-.63, .98, .26]], .027, MAT.plasticWhite);
  put(g, cushion(.41, .09, .40, .040, MAT.plasticWhite), -.62, 1.00, .29);
  put(g, cushion(.35, .013, .31, .006, MAT.plasticGrey), -.62, 1.052, .28);
  const control = put(g, cushion(.19, .045, .085, .017, MAT.plasticWhite), -.62, .987, .51);
  control.rotation.x = .28;
  for (let i = 0; i < 4; i++) put(control, box(.026, .006, .020, i === 3 ? MAT.blueAccent : MAT.corianBlue), -.059 + i * .039, .025, 0);
  for (let i = 0; i < 4; i++) {
    const x = -.75 + i * .083;
    put(g, cushion(.055, .09, .07, .015, MAT.plasticWhite), x, .895, .47);
    const tool = put(g, cyl(.012, .16, MAT.chrome, 12), x, .955, .50);
    tool.rotation.x = -.18;
    tube(g, [[x, .88, .50], [x - .012, .28 + i * .014, .60],
      [x + .035, .23 + i * .014, .43], [x + .04, .91, .28]], .009, hoseMat);
  }
  put(g, cushion(.20, .045, .15, .018, MAT.plasticGrey), .48, .04, .49);
  put(g, box(.18, .022, .13, MAT.rubber), .48, .011, .49);
  for (const x of [.437, .523]) put(g, cushion(.071, .023, .10, .010, MAT.plasticDark), x, .072, .49);
  tube(g, [[.48, .04, .44], [.41, .035, .29], [.28, .10, .16]], .010, MAT.plasticDark);
  return g;
}

export function gynecologyBed() {
  const g = new THREE.Group();
  const back = new THREE.Group();
  put(back, cushion(.68, .13, .94, .045, MAT.corianBlue), 0, 0, 0);
  put(back, cushion(.43, .080, .24, .03, MAT.bedSheet), 0, .085, -.30);
  back.rotation.x = .22;
  put(g, back, 0, .87, -.44);
  put(g, box(.70, .13, .51, MAT.plasticWhite), 0, .67, .17);
  put(g, cushion(.68, .105, .40, .045, MAT.corianBlue), 0, .788, .085);
  const tray = put(g, box(.39, .048, .29, MAT.steel), 0, .61, .52);
  tray.rotation.x = .08;
  put(g, cyl(.13, .58, MAT.steel, 18), 0, .31, .04);
  put(g, box(.58, .10, .72, MAT.darkMetal), 0, .08, .04);
  put(g, box(.54, .035, .68, MAT.rubber), 0, .0175, .04);
  for (const s of [-1, 1]) {
    put(g, box(.045, .58, .045, MAT.chrome), s * .30, .34, -.67);
    put(g, box(.055, .055, .055, MAT.rubber), s * .30, .0275, -.67);
    put(g, box(.128, .105, .21, MAT.corianBlue), s * .252, .79, .365);
    const arm = put(g, box(.040, .43, .040, MAT.chrome), s * .365, .850, .56);
    arm.rotation.z = -s * .29;
    put(g, box(.036, .036, .34, MAT.chrome), s * .423, .999, .68);
    const knee = put(g, cushion(.225, .078, .285, .037, MAT.plasticDark), s * .424, 1.07, .74);
    knee.rotation.z = -s * .22;
    knee.rotation.y = -s * .20;
    put(g, box(.018, .027, .285, MAT.steel), s * .488, 1.125, .74).rotation.y = -s * .20;
  }
  return g;
}

export function clinicalExamChair() {
  const g = new THREE.Group();
  put(g, cushion(.62, .075, .66, .035, MAT.plasticGrey), 0, .064, 0);
  put(g, box(.56, .032, .60, MAT.rubber), 0, .016, 0);
  put(g, cyl(.115, .46, MAT.steel, 20), 0, .29, 0);
  put(g, cushion(.55, .12, .52, .045, MAT.corianBlue), 0, .59, 0);
  put(g, cushion(.53, .66, .13, .045, MAT.corianBlue), 0, .945, -.26).rotation.x = -.13;
  put(g, box(.055, .22, .052, MAT.chrome), 0, 1.26, -.31);
  put(g, cushion(.30, .16, .105, .038, MAT.corianBlue), 0, 1.38, -.29);
  put(g, box(.051, .44, .051, MAT.chrome), 0, .325, .287).rotation.x = -.35;
  put(g, cushion(.46, .040, .228, .016, MAT.darkMetal), 0, .16, .407);
  for (const s of [-1, 1]) {
    put(g, box(.038, .23, .045, MAT.chrome), s * .327, .70, -.018);
    put(g, cushion(.093, .065, .39, .026, MAT.plasticDark), s * .327, .826, .013);
  }
  return g;
}

function opticalStand() {
  const g = new THREE.Group();
  put(g, box(.53, .045, .54, MAT.plasticWhite), 0, .755, 0);
  put(g, box(.23, .67, .29, MAT.plasticGrey), 0, .378, -.028);
  put(g, box(.47, .055, .46, MAT.darkMetal), 0, .058, 0);
  put(g, box(.43, .035, .42, MAT.rubber), 0, .0175, 0);
  return g;
}

function opticalHeadrest(g, z, low, high) {
  for (const s of [-1, 1]) put(g, cyl(.013, high - .80, MAT.chrome, 12), s * .146, (high + .80) / 2, z);
  put(g, cushion(.203, .035, .095, .013, MAT.plasticWhite), 0, low, z);
  put(g, cushion(.314, .043, .068, .017, MAT.plasticWhite), 0, high, z);
}

export function slitLamp() {
  const g = opticalStand();
  opticalHeadrest(g, .195, 1.00, 1.335);
  put(g, box(.38, .067, .29, MAT.plasticGrey), 0, .814, -.047);
  put(g, cyl(.048, .22, MAT.chrome), 0, .973, -.119);
  put(g, box(.245, .111, .13, MAT.plasticWhite), 0, 1.10, -.122);
  for (const x of [-.054, .054]) {
    put(g, cyl(.033, .093, MAT.darkMetal), x, 1.136, -.204).rotation.x = Math.PI / 2;
  }
  put(g, box(.045, .055, .188, MAT.steel), .112, .873, .011);
  put(g, cyl(.034, .28, MAT.plasticGrey), .112, 1.027, .064);
  put(g, box(.093, .09, .072, MAT.plasticWhite), .085, 1.163, .064);
  put(g, box(.009, .045, .016, MAT.lightWarm), .033, 1.164, .078);
  put(g, cyl(.014, .07, MAT.darkMetal), -.13, .87, -.179).rotation.x = -.30;
  return g;
}

export function autorefractor() {
  const g = opticalStand();
  opticalHeadrest(g, .195, 1.03, 1.36);
  put(g, cushion(.34, .082, .34, .026, MAT.plasticGrey), 0, .826, -.025);
  put(g, cushion(.32, .345, .275, .045, MAT.plasticWhite), 0, 1.04, -.058);
  put(g, cyl(.048, .055, MAT.darkMetal), 0, 1.145, .098).rotation.x = Math.PI / 2;
  put(g, cyl(.026, .021, MAT.screen), 0, 1.145, .132).rotation.x = Math.PI / 2;
  put(g, box(.18, .125, .022, MAT.plasticDark), 0, 1.078, -.205);
  put(g, box(.15, .092, .008, MAT.screen), 0, 1.080, -.220);
  return g;
}

export function lensmeter() {
  const g = new THREE.Group();
  put(g, cushion(.236, .055, .236, .021, MAT.plasticGrey), 0, .028, 0);
  put(g, cushion(.198, .34, .158, .023, MAT.plasticWhite), 0, .215, -.028);
  put(g, box(.153, .115, .024, MAT.plasticDark), 0, .292, .059);
  put(g, box(.125, .084, .008, MAT.screen), 0, .294, .075);
  put(g, box(.15, .017, .07, MAT.chrome), 0, .102, .082);
  put(g, cyl(.024, .065, MAT.darkMetal), 0, .149, .071);
  put(g, cyl(.032, .016, MAT.plasticGrey), 0, .185, .071);
  return g;
}

export function entScope() {
  const g = new THREE.Group();
  put(g, box(.48, .66, .44, MAT.plasticWhite), 0, .36, 0);
  put(g, box(.39, .26, .035, MAT.plasticDark), 0, .75, .225);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(.34, .20), scrMat(emrTexture(), .9));
  screen.position.set(0, .76, .247);
  g.add(screen);
  put(g, box(.38, .04, .30, MAT.plasticGrey), 0, .84, .12);
  put(g, cyl(.025, .42, MAT.chrome, 10), 0, 1.06, -.12);
  for (const s of [-1, 1]) {
    const scope = cyl(.022, .22, MAT.darkMetal, 10);
    scope.rotation.z = Math.PI / 2;
    put(g, scope, s * .12, 1.24, -.12);
    put(g, cyl(.04, .05, MAT.plasticGrey, 12), s * .24, 1.24, -.12);
    put(g, cyl(.024, .14, MAT.chrome, 10), s * .22, .91, .05);
  }
  for (const s of [-1, 1]) for (const z of [-.16, .16]) {
    const wheel = cyl(.045, .025, MAT.rubber, 10);
    wheel.rotation.z = Math.PI / 2;
    put(g, wheel, s * .20, .05, z);
  }
  put(g, box(.14, .10, .12, MAT.plasticWhite), .30, .65, -.10);
  put(g, box(.10, .02, .10, MAT.steel), .30, .71, -.10);
  const scope = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(.10, 1.245, -.115), new THREE.Vector3(.19, 1.15, .025),
    new THREE.Vector3(.16, .99, .14), new THREE.Vector3(.07, 1.015, .196),
  ]), 16, .012, 8), MAT.plasticDark);
  g.add(scope);
  return g;
}

export function patientMonitor({ mount = 'stand' } = {}) {
  const g = new THREE.Group();
  put(g, box(0.34, 0.3, 0.1, MAT.plasticWhite), 0, 0, 0);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.24), scrMat(vitalsTexture(), 1.15));
  scr.position.set(0, 0.01, 0.053);
  g.add(scr);
  put(g, box(0.32, 0.02, 0.02, MAT.plasticDark), 0, -0.15, 0.06);
  if (mount === 'stand') {
    put(g, cyl(0.02, 0.9, MAT.chrome, 10), 0, -0.62, 0.02);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const leg = box(0.03, 0.03, 0.26, MAT.chrome);
      leg.position.set(Math.cos(a) * 0.12, -1.06, Math.sin(a) * 0.12);
      leg.rotation.y = -a;
      g.add(leg);
    }
  }
  // cables
  for (let i = 0; i < 3; i++) {
    const cable = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.1 + i * 0.1, -0.16, 0.05),
        new THREE.Vector3(-0.14 + i * 0.1, -0.5, 0.16),
        new THREE.Vector3(-0.2 + i * 0.12, -0.75, 0.1),
      ]), 8, 0.008, 5),
      new THREE.MeshStandardMaterial({ color: [0x2b3a42, 0x9a2f2f, 0x2f6b48][i], roughness: 0.8 }),
    );
    g.add(cable);
  }
  return g;
}

export function ceilingArm({ length = 1.6, monitor = true } = {}) {
  const g = new THREE.Group();
  put(g, box(0.18, 0.12, 0.18, MAT.plasticWhite), 0, 0, 0);
  const a1 = cyl(0.06, length * 0.6, MAT.plasticWhite, 12);
  a1.rotation.z = Math.PI / 2;
  put(g, a1, length * 0.3, -0.1, 0);
  put(g, box(0.16, 0.16, 0.16, MAT.plasticGrey), length * 0.6, -0.1, 0);
  const a2 = cyl(0.05, length * 0.55, MAT.plasticWhite, 12);
  a2.rotation.z = Math.PI / 2;
  a2.rotation.y = 0.5;
  put(g, a2, length * 0.68, -0.36, 0.16);
  if (monitor) {
    const m = patientMonitor({ mount: 'arm' });
    m.position.set(length * 0.82, -0.55, 0.3);
    m.rotation.y = -0.35;
    g.add(m);
  }
  return g;
}

export function resuscitationPendant(ceiling, bedNumber) {
  const g = new THREE.Group();
  g.name = `抢救床 ${bedNumber} · 吊塔与心电监护`;
  g.userData.ceilingAttachment = 'medical';
  const beamY = ceiling - .69;
  const beamZ = -.80;
  const mountX = -.37;
  const towerX = .63;
  put(g, cyl(.133, .075, MAT.plasticWhite, 24), mountX, ceiling - .035, beamZ + .23);
  put(g, cyl(.073, .31, MAT.aluminium), mountX, ceiling - .18, beamZ + .23);
  put(g, cushion(.64, .14, .203, .05, MAT.plasticWhite), -.10, ceiling - .30, beamZ + .23);
  put(g, cyl(.117, .14, MAT.plasticGrey), .19, ceiling - .33, beamZ + .23);
  const returnArm = put(g, cushion(.49, .12, .17, .041, MAT.plasticWhite), .28, ceiling - .422, beamZ + .115);
  returnArm.rotation.y = .78;
  put(g, cyl(.081, .21, MAT.aluminium), .43, beamY + .16, beamZ);

  put(g, cushion(1.62, .20, .233, .058, MAT.plasticWhite), .01, beamY, beamZ);
  put(g, cushion(1.44, .102, .012, .005, MAT.plasticGrey), .01, beamY, beamZ + .119);
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(.43, .071), signMaterial(
    `抢救床旁 ${bedNumber}`, '', { w: 768, h: 128, bg: '#963f34', fg: '#fff7e9', accent: '#c67e6b' }));
  put(g, plaque, .26, beamY + .001, beamZ + .129);
  put(g, box(1.23, .011, .036, MAT.ledBlue), 0, beamY - .104, beamZ + .028);

  for (const [i, material] of [MAT.greenAccent, MAT.blueAccent, MAT.plasticGrey].entries()) {
    const portX = -.58 + i * .134;
    const ring = put(g, cyl(.031, .019, material, 14), portX, beamY, beamZ + .132);
    const socket = put(g, cyl(.013, .020, MAT.plasticDark, 12), portX, beamY, beamZ + .143);
    ring.rotation.x = socket.rotation.x = Math.PI / 2;
  }
  put(g, cyl(.027, .70, MAT.steel), -.62, beamY - .445, beamZ);
  put(g, infusionHooks(), -.62, beamY - .23, beamZ);
  put(g, cushion(.22, .87, .20, .042, MAT.plasticWhite), towerX, beamY - .515, beamZ);
  put(g, box(.081, .66, .017, MAT.aluminium), towerX, beamY - .515, beamZ + .105);
  put(g, cushion(.40, .06, .35, .025, MAT.plasticGrey), towerX, 1.47, beamZ + .13);
  put(g, cushion(.38, .06, .35, .025, MAT.plasticGrey), towerX, 1.24, beamZ + .13);
  const screen = patientMonitor({ mount: 'arm' });
  screen.rotation.y = -.26;
  put(g, screen, towerX - .023, 1.80, beamZ + .183);

  put(g, box(.185, .108, .154, MAT.plasticWhite), towerX, 1.32, beamZ + .15);
  put(g, box(.102, .044, .012, MAT.ledGreen), towerX - .019, 1.335, beamZ + .233);
  const canister = put(g, cyl(.054, .155, MAT.plasticGrey, 16), -.62, 1.59, beamZ + .03);
  put(g, cyl(.058, .025, MAT.blueAccent, 16), canister.position.x, 1.675, canister.position.z);
  return g;
}

function infusionHooks() {
  const hook = new THREE.Group();
  put(hook, box(.24, .023, .024, MAT.steel), 0, 0, 0);
  for (const x of [-.10, .10]) put(hook, box(.023, .05, .024, MAT.steel), x, .016, 0);
  return hook;
}

export function anesthesiaMachine() {
  const g = new THREE.Group();
  put(g, box(0.62, 0.95, 0.55, MAT.plasticWhite), 0, 0.5, 0);
  put(g, box(0.56, 0.06, 0.5, MAT.plasticGrey), 0, 0.98, 0);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.32), scrMat(vitalsTexture(), 1.0));
  m.position.set(0, 1.32, 0.28);
  m.rotation.x = -0.12;
  g.add(m);
  put(g, box(0.5, 0.34, 0.06, MAT.plasticDark), 0, 1.3, 0.25);
  for (let i = 0; i < 3; i++) {
    put(g, cyl(0.045, 0.3, [MAT.greenAccent, MAT.plasticGrey, MAT.blueAccent][i], 12), -0.18 + i * 0.16, 1.05, 0.2);
  }
  // gas cylinders + hoses
  for (let i = 0; i < 2; i++) {
    put(g, cyl(0.08, 0.7, MAT.chrome, 12), 0.24, 0.55, -0.2 + i * 0.16);
  }
  const hose = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.2, 1.1, 0.1), new THREE.Vector3(0.35, 1.4, 0.3),
      new THREE.Vector3(0.2, 1.5, 0.5), new THREE.Vector3(0.05, 1.35, 0.55),
    ]), 16, 0.022, 6),
    new THREE.MeshStandardMaterial({ color: 0x3d5a66, roughness: 0.7 }),
  );
  g.add(hose);
  for (const s of [-1, 1]) for (const sz of [-1, 1]) {
    const w = cyl(0.05, 0.03, MAT.rubber, 10);
    w.rotation.z = Math.PI / 2;
    put(g, w, s * 0.25, 0.05, sz * 0.2);
  }
  return g;
}

export function surgicalLight() {
  const g = new THREE.Group();
  put(g, cyl(0.05, 0.5, MAT.plasticWhite, 12), 0, 0.75, 0);
  put(g, box(0.12, 0.12, 1.15, MAT.plasticWhite), 0, 1.0, 0.5);
  for (const [dx, dz] of [[-0.35, 0.95], [0.35, 0.85]]) {
    const head = new THREE.Group();
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), MAT.aluminium);
    dome.rotation.x = Math.PI;
    dome.position.y = 0.1;
    head.add(dome);
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.3, 24), MAT.lightPanel);
    glass.rotation.x = Math.PI / 2;
    glass.position.y = 0.02;
    head.add(glass);
    head.position.set(dx, 0.9, dz);
    g.add(head);
    put(g, cyl(0.025, 0.26, MAT.plasticWhite, 8), dx, 1.03, dz - 0.1);
  }
  return g;
}

export function operatingTable() {
  const g = new THREE.Group();
  put(g, box(0.62, 0.12, 2.0, MAT.plasticGrey), 0, 0.86, 0);
  put(g, box(0.6, 0.11, 1.95, MAT.bedSheet), 0, 0.97, 0);
  put(g, box(0.28, 0.08, 0.34, MAT.plasticWhite), 0, 1.05, -0.8);
  for (const s of [-1, 1]) put(g, box(0.12, 0.06, 0.5, MAT.plasticWhite), s * 0.36, 0.94, 0.1);
  put(g, cyl(0.14, 0.7, MAT.steel, 16), 0, 0.45, 0.1);
  put(g, box(0.7, 0.12, 1.1, MAT.darkMetal), 0, 0.1, 0.1);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const w = cyl(0.06, 0.035, MAT.rubber, 10);
    w.rotation.z = Math.PI / 2;
    put(g, w, sx * 0.34, 0.05, sz * 0.42);
  }
  return g;
}

export function ecgMachine() {
  const g = new THREE.Group();
  put(g, box(0.42, 0.16, 0.36, MAT.plasticWhite), 0, 0.72, 0);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.24), scrMat(vitalsTexture(), 1.0));
  m.position.set(0, 0.88, 0.19);
  m.rotation.x = -0.35;
  g.add(m);
  put(g, box(0.44, 0.3, 0.06, MAT.plasticGrey), 0, 0.86, 0.16);
  put(g, box(0.28, 0.02, 0.24, MAT.bedSheet), 0, 0.95, -0.05);
  put(g, cyl(0.02, 0.72, MAT.chrome, 8), 0, 0.38, 0);
  for (const s of [-1, 1]) for (const sz of [-1, 1]) {
    put(g, box(0.03, 0.3, 0.03, MAT.chrome), s * 0.2, 0.16, sz * 0.18);
    const w = cyl(0.05, 0.03, MAT.rubber, 8);
    w.rotation.z = Math.PI / 2;
    put(g, w, s * 0.22, 0.05, sz * 0.18);
  }
  const cable = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.1, 0.7, 0.18), new THREE.Vector3(0.2, 0.3, 0.2), new THREE.Vector3(0.1, 0.05, 0.1),
    ]), 12, 0.01, 5),
    new THREE.MeshStandardMaterial({ color: 0x203038, roughness: 0.8 }),
  );
  g.add(cable);
  return g;
}

/* ------------------------------------------------------------------ */
/* imaging                                                             */
/* ------------------------------------------------------------------ */

export function ctScanner() {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.85, 0.42, 20, 40),
    new THREE.MeshStandardMaterial({ color: 0xf2f5f4, roughness: 0.35, metalness: 0.1 }),
  );
  ring.rotation.y = Math.PI / 2;
  ring.position.y = 1.15;
  ring.castShadow = true;
  g.add(ring);
  // bore
  const bore = new THREE.Mesh(new THREE.CircleGeometry(0.62, 32), new THREE.MeshStandardMaterial({ color: 0x2a363c, roughness: 0.6 }));
  bore.rotation.y = -Math.PI / 2;
  bore.position.set(-0.44, 1.15, 0);
  g.add(bore);
  put(g, box(2.0, 0.5, 2.3, MAT.plasticWhite), 0, 0.25, 0);
  put(g, box(0.5, 1.4, 1.6, MAT.plasticGrey), 1.1, 0.9, 0.3);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.28), scrMat(emrTexture(), 0.7));
  scr.position.set(1.34, 1.35, 0.55);
  scr.rotation.y = Math.PI / 2;
  g.add(scr);
  // patient table
  put(g, box(0.6, 0.12, 2.4, MAT.plasticWhite), 0, 0.62, 0);
  put(g, box(0.55, 0.08, 2.2, MAT.bedSheet), 0, 0.71, 0);
  put(g, box(0.5, 0.5, 0.5, MAT.plasticGrey), 0, 0.32, 0.2);
  // ceiling gantry light
  put(g, box(1.6, 0.04, 0.12, MAT.lightPanel), 0, 2.9, 0.9);
  return g;
}

export function ultrasound() {
  const g = new THREE.Group();
  put(g, box(0.5, 0.75, 0.55, MAT.plasticWhite), 0, 0.45, 0);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.3), scrMat(emrTexture(), 0.9));
  m.position.set(0, 1.2, 0.2);
  m.rotation.x = -0.2;
  g.add(m);
  put(g, box(0.44, 0.34, 0.05, MAT.plasticDark), 0, 1.18, 0.18);
  put(g, box(0.36, 0.04, 0.3, MAT.plasticGrey), 0, 1.0, 0.3);
  for (const s of [-1, 1]) for (const sz of [-1, 1]) {
    const w = cyl(0.05, 0.03, MAT.rubber, 10);
    w.rotation.z = Math.PI / 2;
    put(g, w, s * 0.24, 0.05, sz * 0.22);
  }
  return g;
}

/* ------------------------------------------------------------------ */
/* laboratory                                                          */
/* ------------------------------------------------------------------ */

export function labBench({ w = 2.4, h = 0.9, d = 0.75, equipped = true } = {}) {
  const g = new THREE.Group();
  g.name = '检验科 · 落地实验工作台';
  g.userData.labBench = { width: w, height: h, depth: d };
  put(g, box(w, 0.05, d, MAT.corian), 0, h, 0);
  const plinth = .12, underside = h - .025;
  put(g, box(w - .06, underside - plinth, d - .1, MAT.laminate), 0, (underside + plinth) / 2, 0);
  put(g, box(w - .12, plinth + .004, d - .16, MAT.plasticDark), 0, (plinth + .004) / 2, 0);
  for (let i = 0; i < Math.floor(w / 1.2); i++) {
    put(g, box(0.9, 0.03, 0.02, MAT.darkMetal), -w / 2 + 0.6 + i * 1.2, h - 0.3, d / 2 - 0.05);
  }
  if (!equipped) return g;
  // Bench analyser and sample rack.
  put(g, cushion(.58, .42, .46, .035, MAT.plasticWhite), w / 2 - .50, h + .21, -.05);
  put(g, box(.55, .085, .425, MAT.plasticGrey), w / 2 - .50, h + .076, -.05);
  put(g, box(.50, .025, .399, MAT.darkMetal), w / 2 - .50, h + .321, -.05);
  const led = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.1), MAT.screen);
  led.position.set(w / 2 - 0.5, h + 0.28, d / 2 - 0.27);
  g.add(led);
  put(g, sampleTubeRack(), -w / 2 + .49, h + .025, .145);
  return g;
}

export function sampleTubeRack() {
  const g = new THREE.Group();
  g.name = '样本试管架';
  put(g, box(.22, .025, .108, MAT.plasticGrey), 0, .0125, 0);
  put(g, box(.22, .018, .103, MAT.plasticDark), 0, .049, 0);
  const tubeMaterial = MAT.glass;
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * .040;
    put(g, cyl(.012, .096, tubeMaterial, 10), x, .064, 0);
    put(g, cyl(.015, .021, i % 2 ? MAT.blueAccent : MAT.red, 10), x, .112, 0);
  }
  return g;
}

export function analyzer({ h = 1.5 } = {}) {
  const g = new THREE.Group();
  put(g, box(0.9, h, 0.62, MAT.plasticWhite), 0, h / 2, 0);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.3), scrMat(emrTexture(), 0.8));
  scr.position.set(0, h - 0.28, 0.32);
  g.add(scr);
  put(g, box(0.7, 0.06, 0.02, MAT.plasticGrey), 0, 0.7, 0.32);
  put(g, box(0.8, 0.16, 0.04, MAT.plasticDark), 0, h * 0.45, 0.32);
  return g;
}

export function biosafetyCabinet() {
  const g = new THREE.Group();
  g.name = '生物安全柜';
  for (const x of [-.45, .45]) for (const z of [-.28, .28])
    put(g, cyl(.028, .10, MAT.steel, 16), x, .05, z);
  put(g, box(1.08, .70, .71, MAT.plasticWhite), 0, .45, 0);
  put(g, box(1.10, .043, .75, MAT.steel), 0, .827, 0);
  // The work chamber has real side and back panels. An upper sash leaves
  // an open reach-in band above the stainless working surface.
  for (const x of [-.528, .528]) put(g, box(.044, .98, .72, MAT.plasticWhite), x, 1.29, 0);
  put(g, box(1.012, .98, .029, MAT.steel), 0, 1.29, -.345);
  put(g, box(1.10, .24, .75, MAT.plasticWhite), 0, 1.88, 0);
  put(g, box(.96, .02, .065, MAT.lightPanel), 0, 1.748, -.18);
  for (let i = 0; i < 20; i++) put(g, box(.032, .003, .083, MAT.plasticDark), (i - 9.5) * .047, .850, .302);
  const sash = new THREE.Mesh(new THREE.PlaneGeometry(1.005, .46), MAT.glass);
  sash.position.set(0, 1.51, .365);
  g.add(sash);
  for (const y of [1.267, 1.753]) put(g, box(1.012, .026, .043, MAT.aluminium), 0, y, .365);
  put(g, box(.24, .022, .048, MAT.steel), 0, 1.263, .397);
  for (const x of [-.025, .025]) put(g, box(.006, .11, .025, MAT.steel), x, .45, .369);
  return finishEquipment(g);
}

/* ------------------------------------------------------------------ */
/* fixtures                                                            */
/* ------------------------------------------------------------------ */

function washBowl(group, x, y, z, radius = .25) {
  const profile = [[.09, -.18], [.18, -.13], [.235, -.04], [.25, .015], [.244, .036],
    [.225, .038], [.212, .015], [.185, -.063], [.12, -.115], [.028, -.13]];
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 48), MAT.plasticWhite);
  bowl.scale.set(radius / .25, 1, radius / .25 * .82);
  put(group, bowl, x, y, z);
  put(group, cyl(.026, .007, MAT.steel, 24), x, y - .129, z);
  put(group, cyl(.012, .008, MAT.plasticDark, 16), x, y - .124, z);
}

export function handWashBasin() {
  const g = new THREE.Group();
  g.name = '图纸圆形洗手池';
  washBowl(g, 0, .83, .017, .265);
  put(g, box(.54, .105, .09, MAT.plasticWhite), 0, .79, -.16);
  put(g, box(.56, .43, .018, MAT.corian), 0, 1.045, -.218);
  const tap = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, .85, -.15), new THREE.Vector3(0, 1.08, -.15),
    new THREE.Vector3(0, 1.12, -.025), new THREE.Vector3(0, 1.055, .027),
  ]), 20, .013, 8), MAT.chrome);
  g.add(tap);
  put(g, cyl(.026, .024, MAT.steel, 20), 0, .857, -.15);
  put(g, box(.024, .018, .009, MAT.plasticDark), 0, .90, -.133);
  // The CAD symbol is wall-mounted, but the visible drain/support must still
  // meet the finished floor. The old short stem stopped in mid-air below the
  // bowl and made some sinks look detached when viewed from the side.
  put(g, cyl(.026, .68, MAT.chrome, 12), 0, .36, -.04);
  put(g, box(.08, .03, .18, MAT.chrome), 0, .015, -.095);
  put(g, box(.078, .16, .07, MAT.plasticWhite), .208, 1.15, -.173);
  put(g, box(.043, .03, .02, MAT.plasticDark), .208, 1.086, -.132);
  put(g, box(.12, .14, .06, MAT.plasticWhite), -.195, 1.15, -.177);
  put(g, box(.08, .045, .012, MAT.bedSheet), -.195, 1.07, -.14);
  return g;
}

export function sinkUnit({ mirror = true, width = 1.2 } = {}) {
  const g = new THREE.Group();
  put(g, box(width, 0.75, 0.5, MAT.laminate), 0, 0.38, 0);
  put(g, box(width - 0.05, 0.08, 0.52, MAT.corian), 0, 0.78, 0);
  washBowl(g, 0, .84, .02, .20);
  const tap = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.015, 8, 16, Math.PI / 2), MAT.chrome);
  tap.position.set(0, 0.95, -0.12);
  tap.rotation.x = Math.PI / 2;
  g.add(tap);
  if (mirror) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.2, 1.0), MAT.mirror);
    m.position.set(0, 1.62, -0.24);
    g.add(m);
    put(g, box(width - 0.12, 1.06, 0.03, MAT.aluminium), 0, 1.62, -0.27);
  }
  put(g, box(0.07, 0.16, 0.07, MAT.plasticWhite), 0.36, 0.88, -0.1);
  return g;
}

export function toiletStall() {
  const g = new THREE.Group();
  put(g, box(0.06, 2.0, 1.5, MAT.laminate), -0.6, 1.0, 0);
  const door = box(0.05, 1.9, 0.68, MAT.laminate);
  put(g, door, 0.6, 0.95, -0.75);
  put(g, box(0.03, 1.9, 0.03, MAT.aluminium), 0.6, 0.95, -1.1);
  put(g, box(0.38, 0.4, 0.55, MAT.plasticWhite), 0, 0.2, 0.1);
  put(g, box(0.4, 0.05, 0.55, MAT.plasticWhite), 0, 0.42, 0.1);
  put(g, box(0.06, 0.04, 0.55, MAT.chrome), 0.35, 0.75, 0.1);
  put(g, box(0.16, 0.42, 0.16, MAT.plasticWhite), 0, 0.6, -0.25);
  return g;
}

export function squatToilet({ cubicle = false } = {}) {
  const g = new THREE.Group();
  g.name = '蹲式厕位';
  put(g, box(.54, .045, .72, MAT.plasticWhite), 0, .025, 0);
  put(g, cushion(.24, .015, .48, .10, MAT.plasticDark), 0, .050, .015);
  for (const side of [-1, 1]) {
    put(g, box(.11, .018, .52, MAT.plasticWhite), side * .205, .056, .02);
    for (let i = 0; i < 8; i++) put(g, box(.09, .006, .012, MAT.plasticGrey), side * .205, .067, -.19 + i * .059);
  }
  put(g, cyl(.018, .79, MAT.chrome, 10), 0, .43, -.33);
  put(g, box(.12, .08, .06, MAT.chrome), 0, .85, -.33);
  if (cubicle) {
    for (const side of [-1, 1]) {
      put(g, box(.025, 1.83, 1.21, MAT.laminate), side * .465, 1.04, 0);
      put(g, cyl(.018, .14, MAT.aluminium, 8), side * .465, .08, .49);
    }
    const hinge = new THREE.Group();
    hinge.position.set(-.45, 0, .59); hinge.rotation.y = .72; g.add(hinge);
    put(hinge, box(.85, 1.78, .025, MAT.laminate), .425, 1.04, 0);
    put(hinge, box(.035, .10, .04, MAT.chrome), .77, 1.02, .035);
  }
  return g;
}

export function urinal() {
  const g = new THREE.Group();
  g.name = '壁挂小便器';
  g.userData.fixtureMount = 'wall';
  put(g, cushion(.32, .64, .18, .065, MAT.plasticWhite), 0, .78, -.07);
  put(g, cushion(.29, .10, .30, .04, MAT.plasticWhite), 0, .47, .015);
  put(g, box(.20, .40, .035, MAT.plasticDark), 0, .75, .025);
  put(g, box(.035, .035, .025, MAT.chrome), 0, 1.16, -.12);
  put(g, cyl(.018, .22, MAT.chrome, 8), 0, .29, -.07);
  put(g, box(.018, .72, .34, MAT.laminate), -.22, .85, -.015);
  return g;
}

export function seatedToilet() {
  const g = new THREE.Group();
  g.name = '坐式便器';
  put(g, box(.27, .025, .35, MAT.plasticWhite), 0, .0125, .03);
  put(g, cushion(.32, .34, .43, .07, MAT.plasticWhite), 0, .19, .03);
  const seat = new THREE.Shape();
  seat.absellipse(0, 0, .205, .285, 0, Math.PI * 2, false);
  const opening = new THREE.Path();
  opening.absellipse(0, .015, .132, .203, 0, Math.PI * 2, true);
  seat.holes.push(opening);
  const rim = new THREE.Mesh(new THREE.ExtrudeGeometry(seat, { depth: .035, bevelEnabled: false, curveSegments: 32 }), MAT.plasticWhite);
  rim.rotation.x = -Math.PI / 2;
  put(g, rim, 0, .43, .035);
  put(g, cushion(.245, .025, .38, .07, MAT.plasticGrey), 0, .405, .02);
  put(g, box(.37, .42, .14, MAT.plasticWhite), 0, .59, -.31);
  put(g, box(.08, .014, .035, MAT.chrome), .10, .806, -.31);
  for (const child of g.children) child.position.z += .03;
  return g;
}

export function accessibleToilet() {
  const g = new THREE.Group();
  g.name = '无障碍坐便器与双侧扶手';
  put(g, box(.27, .025, .35, MAT.plasticWhite), 0, .0125, .03);
  put(g, cushion(.32, .34, .43, .07, MAT.plasticWhite), 0, .19, .03);
  put(g, cushion(.39, .08, .57, .09, MAT.plasticWhite), 0, .43, .04);
  put(g, cushion(.23, .012, .36, .08, MAT.plasticDark), 0, .475, .05);
  put(g, box(.37, .42, .14, MAT.plasticWhite), 0, .59, -.31);
  put(g, box(.08, .014, .035, MAT.chrome), .10, .806, -.31);
  for (const side of [-1, 1]) {
    put(g, box(.034, .034, .72, MAT.chrome), side * .39, .73, .015);
    put(g, cyl(.017, .71, MAT.chrome, 10), side * .39, .37, .34);
    put(g, cyl(.025, .02, MAT.chrome, 12), side * .39, .01, .34);
    put(g, box(.08, .10, .025, MAT.chrome), side * .39, .73, -.365);
  }
  put(g, box(.07, .10, .04, MAT.red), -.38, 1.05, -.35);
  put(g, cyl(.005, .72, MAT.red, 6), -.38, .65, -.32);
  return g;
}

export function showerRoom() {
  const g = new THREE.Group();
  put(g, box(0.9, 0.06, 1.2, MAT.tileFloor), 0, 0.03, 0);
  put(g, new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.9), MAT.glass), 0, 1.0, 0.6).rotation.y = 0;
  put(g, cyl(0.02, 1.0, MAT.chrome, 8), 0.4, 1.8, -0.5);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.02, 0.08, 14), MAT.chrome);
  head.position.set(0.4, 2.28, -0.45);
  g.add(head);
  return g;
}

export function waterDispenser() {
  const g = new THREE.Group();
  put(g, box(0.32, 1.0, 0.34, MAT.plasticWhite), 0, 0.5, 0);
  put(g, box(0.14, 0.16, 0.06, MAT.plasticGrey), 0, 0.72, 0.19);
  const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.38, 16),
    new THREE.MeshPhysicalMaterial({ color: 0xcde9f5, transparent: true, opacity: 0.6, roughness: 0.15 }));
  bottle.position.set(0, 1.2, 0);
  g.add(bottle);
  return g;
}

export function sanitizerStand() {
  const g = new THREE.Group();
  put(g, cyl(0.02, 1.1, MAT.steel, 8), 0, 0.55, 0);
  put(g, cyl(0.22, 0.03, MAT.steel, 16), 0, 0.02, 0);
  put(g, box(0.11, 0.2, 0.11, MAT.plasticWhite), 0, 1.16, 0);
  put(g, box(0.03, 0.05, 0.04, MAT.chrome), 0, 1.04, 0.06);
  return g;
}

export function fireCabinet() {
  const g = new THREE.Group();
  g.name = '嵌墙式消火栓柜';
  // Cabinet body sits within the wall; the glazing and marker remain visible
  // just proud of the finished face.
  put(g, box(.84, 1.16, .17, MAT.red), 0, 1.38, -.045);
  put(g, box(.78, 1.08, .055, MAT.aluminium), 0, 1.38, .042);
  put(g, box(.69, .91, .018, MAT.glassFrost), 0, 1.35, .081);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(.63, .20), signMaterial('消火栓', 'FIRE HOSE', {
    w: 512, h: 144, bg: '#fff9ed', fg: '#ad2823', accent: '#b82922',
  }));
  label.position.set(0, 1.80, .094); g.add(label);
  const reel = new THREE.Mesh(new THREE.TorusGeometry(.15, .042, 8, 20), MAT.red);
  reel.position.set(-.12, .91, .096);
  g.add(reel);
  put(g, cyl(.023, .40, MAT.red, 12), .14, .95, .095);
  put(g, box(.18, .06, .035, MAT.red), .14, .76, .096);
  return g;
}

export function binPair() {
  const g = new THREE.Group();
  put(g, box(0.3, 0.5, 0.3, MAT.yellow), -0.2, 0.25, 0);
  put(g, box(0.3, 0.5, 0.3, MAT.darkMetal), 0.2, 0.25, 0);
  put(g, box(0.32, 0.04, 0.32, MAT.yellow), -0.2, 0.52, 0);
  put(g, box(0.32, 0.04, 0.32, MAT.darkMetal), 0.2, 0.52, 0);
  return g;
}

export function linenTrolley() {
  const g = new THREE.Group();
  put(g, box(0.7, 0.08, 0.5, MAT.aluminium), 0, 0.7, 0);
  put(g, box(0.66, 0.22, 0.46, MAT.bedSheet), 0, 0.85, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    put(g, cyl(0.02, 0.7, MAT.chrome, 8), sx * 0.32, 0.35, sz * 0.22);
    const w = cyl(0.05, 0.03, MAT.rubber, 8);
    w.rotation.z = Math.PI / 2;
    put(g, w, sx * 0.32, 0.05, sz * 0.22);
  }
  put(g, cyl(0.02, 0.9, MAT.chrome, 8), -0.36, 1.0, 0);
  put(g, box(0.5, 0.02, 0.02, MAT.chrome), -0.12, 1.45, 0);
  return g;
}

export function medCart() {
  const g = new THREE.Group();
  put(g, box(0.6, 0.08, 0.46, MAT.plasticWhite), 0, 0.82, 0);
  for (let i = 0; i < 4; i++) {
    put(g, box(0.56, 0.16, 0.42, i === 0 ? MAT.plasticGrey : MAT.plasticWhite), 0, 0.7 - i * 0.18, 0);
    put(g, box(0.24, 0.02, 0.02, MAT.darkMetal), 0, 0.66 - i * 0.18, 0.22);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const w = cyl(0.05, 0.03, MAT.rubber, 8);
    w.rotation.z = Math.PI / 2;
    put(g, w, sx * 0.24, 0.05, sz * 0.18);
  }
  put(g, box(0.3, 0.05, 0.2, MAT.plasticGrey), 0, 0.88, 0.05);
  return g;
}

export function curtainTrack(len = 3.2, { y = 2.6, retracted = .63, bottom = .12, opaque = false } = {}) {
  const g = new THREE.Group();
  g.name = '床旁帘轨'; g.userData.ceilingAttachment = 'curtain';
  put(g, box(len, .035, .045, MAT.aluminium), 0, y, 0);
  for (const s of [-1, 1]) put(g, box(.026, .20, .024, MAT.aluminium), s * (len / 2 - .13), y + .104, 0);
  const width = (1 - retracted) * (len - .10);
  const start = -len / 2 + .055;
  const height = Math.max(.5, y - bottom);
  const cloth = new THREE.PlaneGeometry(width, height, 24, 3);
  const vertices = cloth.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const wave = (vertices.getX(i) / width + .5) * Math.PI * 11;
    vertices.setZ(i, Math.sin(wave) * .025);
    if (vertices.getY(i) < -height * .42) vertices.setY(i, vertices.getY(i) + .012 * Math.cos(wave));
  }
  cloth.computeVertexNormals();
  const c = new THREE.Mesh(cloth, opaque ? MAT.privacyCurtain : MAT.curtain);
  c.position.set(start + width / 2, y - height / 2, 0);
  g.add(c);
  for (let i = 0; i < 7; i++) {
    put(g, box(.017, .048, .026, MAT.plasticWhite), start + width * i / 6, y - .029, 0);
  }
  return g;
}

export function privacyScreen() {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const p = box(0.02, 1.7, 0.55, MAT.fabricGrey);
    p.position.set(0, 0.9, -0.55 + i * 0.55);
    p.rotation.y = (i % 2 ? 1 : -1) * 0.5;
    g.add(p);
    for (const side of [-1, 1]) {
      const x = Math.sin(p.rotation.y) * side * .23, z = p.position.z + Math.cos(p.rotation.y) * side * .23;
      put(g, box(.11, .06, .10, MAT.plasticGrey), x, .03, z);
    }
  }
  return g;
}

export function handrail(len = 3, { y = 0.95, z = 0 } = {}) {
  const g = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, len, 10), MAT.wood);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, y, z);
  bar.castShadow = true;
  g.add(bar);
  for (let i = 0; i <= Math.floor(len / 1.5); i++) {
    const b = box(0.12, 0.03, 0.03, MAT.aluminium);
    b.position.set(-len / 2 + i * 1.5, y - 0.02, z - 0.06);
    g.add(b);
  }
  put(g, box(len, 0.12, 0.02, MAT.wallAccent), 0, y - 0.28, z - 0.09);
  return g;
}

export function plant({ s = 1 } = {}) {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.19, 0.42, 16), MAT.plantPot);
  pot.position.y = 0.21;
  pot.castShadow = true;
  g.add(pot);
  put(g, cyl(0.03, 0.5, MAT.plant, 6), 0, 0.62, 0);
  for (let i = 0; i < 14; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 5), MAT.plant);
    leaf.scale.set(0.35, 0.1, 1);
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 0.3;
    leaf.position.set(Math.cos(a) * r, 0.75 + Math.random() * 0.7, Math.sin(a) * r);
    leaf.rotation.set(Math.random() * 0.7 - 0.35, a, Math.random() * 0.7 - 0.35);
    g.add(leaf);
  }
  g.scale.setScalar(s);
  return g;
}

export function tvDisplay({ w = 1.4, title = '丹阳市人民医院', sub = '急诊就诊流程' } = {}) {
  const g = new THREE.Group();
  const tex = canvasTex(512, 288, (c, cw, ch) => {
    const grd = c.createLinearGradient(0, 0, cw, ch);
    grd.addColorStop(0, '#0b3a52');
    grd.addColorStop(1, '#0f7f9e');
    c.fillStyle = grd;
    c.fillRect(0, 0, cw, ch);
    c.fillStyle = 'rgba(255,255,255,0.08)';
    c.beginPath(); c.arc(cw * 0.85, ch * 0.2, 120, 0, 7); c.fill();
    c.fillStyle = '#fff';
    c.font = '600 40px "PingFang SC",sans-serif';
    c.fillText(title, 40, 90);
    c.fillStyle = '#bfe9f5';
    c.font = '400 28px "PingFang SC",sans-serif';
    c.fillText(sub, 40, 150);
    c.fillStyle = '#7fd8ec';
    c.fillRect(40, 180, 180, 6);
    c.fillStyle = 'rgba(255,255,255,0.8)';
    c.font = '400 22px "PingFang SC",sans-serif';
    c.fillText('挂号 · 分诊 · 就诊 · 检查 · 取药', 40, 225);
  });
  const frame = box(w + 0.06, w * 0.57, 0.06, MAT.black);
  g.add(frame);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.56),
    new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.55, roughness: 0.3 }));
  scr.position.z = 0.035;
  g.add(scr);
  return g;
}

const reservedQueueCodes = new Set();
const queueCodesByName = new Map();

function reserveQueueCodes() {
  for (let attempt = 0; attempt < 1200; attempt++) {
    const first = 100 + Math.floor(Math.random() * 900);
    const codes = Array.from({ length: 4 }, (_, i) => 100 + ((first - 100 + i) % 900));
    if (codes.every(code => !reservedQueueCodes.has(code))) {
      codes.forEach(code => reservedQueueCodes.add(code));
      return codes.map(code => `A${String(code).padStart(3, '0')}`);
    }
  }
  const first = 100 + reservedQueueCodes.size;
  const codes = Array.from({ length: 4 }, (_, i) => 100 + ((first - 100 + i) % 900));
  codes.forEach(code => reservedQueueCodes.add(code));
  return codes.map(code => `A${String(code).padStart(3, '0')}`);
}

export function queueDisplay(name) {
  const g = new THREE.Group();
  g.name = `${name} · 竖屏叫号`;
  // A floor may be released and rebuilt many times. Keep its tiny identifier
  // state, not the old screen texture, and never reserve a new queue each visit.
  if (!queueCodesByName.has(name)) queueCodesByName.set(name, reserveQueueCodes());
  const numbers = queueCodesByName.get(name);
  const tex = canvasTex(432, 768, (ctx, w, h) => {
    ctx.fillStyle = '#edf3f0';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#205d64';
    ctx.fillRect(0, 0, w, 144);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = '700 39px "PingFang SC",sans-serif';
    ctx.fillText(name, w / 2, 65, w - 34);
    ctx.font = '500 23px "PingFang SC",sans-serif';
    ctx.fillText('丹阳市人民医院', w / 2, 112);
    ctx.fillStyle = '#37635e';
    ctx.font = '600 30px "PingFang SC",sans-serif';
    ctx.fillText('当前叫号', w / 2, 208);
    ctx.fillStyle = '#b35238';
    ctx.font = '700 94px sans-serif';
    ctx.fillText(numbers[0], w / 2, 314);
    ctx.fillStyle = '#205d64';
    ctx.font = '600 30px "PingFang SC",sans-serif';
    ctx.fillText('请到本诊室就诊', w / 2, 373);
    ctx.fillStyle = '#d7e3df';
    ctx.fillRect(25, 408, w - 50, 2);
    ctx.font = '600 26px "PingFang SC",sans-serif';
    ctx.fillText('等候队列', w / 2, 460);
    ctx.font = '500 37px sans-serif';
    numbers.slice(1).forEach((number, i) => ctx.fillText(number, w / 2, 516 + i * 59));
    ctx.fillStyle = '#205d64';
    ctx.fillRect(0, h - 70, w, 70);
    ctx.fillStyle = '#f3faf5';
    ctx.font = '500 22px "PingFang SC",sans-serif';
    ctx.fillText('请按叫号顺序就诊', w / 2, h - 28);
  });
  put(g, box(.62, 1.09, .055, MAT.plasticDark), 0, 0, 0);
  put(g, new THREE.Mesh(new THREE.PlaneGeometry(.584, 1.038), scrMat(tex, .55)), 0, 0, .030);
  put(g, box(.025, .008, .008, MAT.ledGreen), .245, -.532, .031);
  return g;
}

let hospitalLogoTex;

export function hospitalLogo() {
  if (!hospitalLogoTex) {
    hospitalLogoTex = new THREE.TextureLoader().load(hospitalLogoUrl);
    hospitalLogoTex.colorSpace = THREE.SRGBColorSpace;
  }
  const g = new THREE.Group();
  g.name = '丹阳市人民医院院徽';
  const plate = cyl(.286, .035, MAT.aluminium, 64);
  plate.rotation.x = Math.PI / 2;
  put(g, plate, 0, 0, 0);
  const face = new THREE.Mesh(new THREE.CircleGeometry(.263, 64), new THREE.MeshStandardMaterial({
    map: hospitalLogoTex, transparent: true, roughness: .7, metalness: .02, side: THREE.DoubleSide,
  }));
  face.position.z = .021;
  g.add(face);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.269, .009, 8, 64), MAT.chrome);
  ring.position.z = .024;
  g.add(ring);
  return g;
}

export function eyeChart() {
  const w = .56, h = .94;
  const tex = canvasTex(672, 1128, (ctx, cw, ch) => {
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = '#17252c'; ctx.textAlign = 'center';
    ctx.font = '600 36px "PingFang SC",sans-serif'; ctx.fillText('视 力 表', cw / 2, 58);
    ctx.fillStyle = '#54616a'; ctx.font = '20px "PingFang SC",sans-serif';
    ctx.fillText('急诊眼科', cw / 2, 94);
    ctx.fillStyle = '#18212a'; ctx.font = '18px sans-serif';
    ctx.fillText('对数', 40, 127); ctx.fillText('小数', cw - 40, 127);
    const counts = [1, 2, 3, 4, 5, 6, 7, 8, 8, 8, 8, 8, 8];
    const acuities = ['0.1', '0.12', '0.15', '0.2', '0.25', '0.3', '0.4', '0.5', '0.6', '0.8', '1.0', '1.2', '1.5'];
    let top = 145;
    for (let row = 0; row < counts.length; row++) {
      const count = counts[row], size = 87 * 10 ** (-row / 10), gap = Math.max(20, size * .6);
      const y = top + size / 2, left = (cw - count * size - (count - 1) * gap) / 2;
      ctx.fillStyle = '#172026'; ctx.font = '18px sans-serif';
      ctx.fillText((4 + row / 10).toFixed(1), 40, y + 6);
      ctx.fillText(acuities[row], cw - 40, y + 6);
      for (let i = 0; i < count; i++) {
        ctx.save(); ctx.translate(left + i * (size + gap) + size / 2, y);
        ctx.rotate(((row * 3 + i * 3 + Math.floor(i / 3)) % 4) * Math.PI / 2);
        // Five equal units form each E, keeping all four directions identical.
        const unit = size / 5;
        ctx.fillRect(-size / 2, -size / 2, unit, size);
        for (const offset of [0, 2, 4]) ctx.fillRect(-size / 2, -size / 2 + offset * unit, size, unit);
        ctx.restore();
      }
      top += Math.max(64, size + 20);
      if (row === 10) {
        ctx.fillStyle = '#b74242'; ctx.fillRect(78, top - 17, cw - 156, 2);
      }
    }
    ctx.fillStyle = '#647078'; ctx.font = '18px "PingFang SC",sans-serif';
    ctx.fillText('丹阳市人民医院', cw / 2, ch - 26);
  });
  const g = new THREE.Group();
  g.userData.wallMounted = { width: w + .04, height: h + .04, title: 'E字视力表' };
  g.add(box(w + .04, h + .04, .025, MAT.aluminium));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  put(g, face, 0, 0, .018);
  return g;
}

export function poster({ w = 0.8, h = 1.1, title = '健康宣教', tint = '#e8f2f5' } = {}) {
  const tex = canvasTex(320, 440, (c, cw, ch) => {
    c.fillStyle = tint;
    c.fillRect(0, 0, cw, ch);
    c.fillStyle = '#0f7f9e';
    c.fillRect(0, 0, cw, 12);
    c.fillStyle = '#123b4d';
    c.font = '600 34px "PingFang SC",sans-serif';
    c.fillText(title, 26, 72);
    c.fillStyle = '#5d7f8e';
    c.font = '400 20px "PingFang SC",sans-serif';
    const lines = ['勤洗手 · 戴口罩', '保持一米社交距离', '如有发热请先至分诊台', '就诊全程请保管好随身物品'];
    lines.forEach((l, i) => c.fillText(l, 26, 122 + i * 34));
    c.strokeStyle = 'rgba(15,127,158,0.25)';
    c.lineWidth = 2;
    c.strokeRect(26, 270, cw - 52, 120);
    c.fillStyle = '#7fa6b5';
    c.font = '400 16px "PingFang SC",sans-serif';
    c.fillText('丹阳市人民医院 · 院感科', 30, 420);
  });
  const g = new THREE.Group();
  g.name = `${title} · 宣传板`;
  g.userData.wallMounted = { width: w + .05, height: h + .05, title };
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
  p.position.z = 0.021;
  g.add(p);
  g.add(box(w + 0.05, h + 0.05, 0.03, MAT.aluminium));
  return g;
}

export function doorSign(name, sub = '') {
  const w = Math.min(1.1, 0.28 + name.length * 0.2);
  const g = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.24),
    signMaterial(name, sub, { w: 640, h: 140, bg: '#ffffff', fg: '#123b4d', accent: '#0f7f9e' }));
  plate.position.z = 0.013;
  g.add(plate);
  const back = box(w + 0.02, 0.26, 0.02, MAT.signWhite);
  back.position.z = -0.012;
  g.add(back);
  return g;
}

export function hangingSign(title, sub = '', arrow = 'arrow-right') {
  const g = new THREE.Group();
  const tex = signTexture(title, sub, { w: 1024, h: 256, kind: 'hanging', arrow });
  const mat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.25, roughness: 0.5, side: THREE.DoubleSide });
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.65), mat);
  panel.position.z = 0.035;
  g.add(panel);
  const back = panel.clone();
  back.rotation.y = Math.PI;
  back.position.z = -0.035;
  g.add(back);
  const frame = box(2.68, 0.72, 0.06, MAT.aluminium);
  frame.position.z = 0;
  g.add(frame);
  for (const s of [-1, 1]) {
    const rod = cyl(0.014, 0.75, MAT.chrome, 6);
    rod.position.set(s * 0.8, 0.72, 0);
    g.add(rod);
  }
  return g;
}

export function directoryBoard(title, lines) {
  const g = new THREE.Group();
  const tex = signTexture(title, lines.join('\n'), {
    w: 1024, h: 620, kind: 'directory', bg: '#ffffff', fg: '#28495c', accent: '#0f6f9c',
  });
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.34),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.1 }));
  panel.position.z = 0.04;
  g.add(panel);
  const back = box(2.3, 1.44, 0.08, MAT.aluminium);
  back.position.z = -0.012;
  g.add(back);
  return g;
}

export function oxygenPanel({ y = 1.35 } = {}) {
  const g = new THREE.Group();
  put(g, box(0.5, 0.28, 0.05, MAT.plasticWhite), 0, y, 0);
  const colors = [MAT.greenAccent, MAT.yellow, MAT.plasticWhite];
  for (let i = 0; i < 3; i++) {
    const o = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 12), colors[i]);
    o.rotation.x = Math.PI / 2;
    o.position.set(-0.14 + i * 0.14, y, 0.035);
    g.add(o);
  }
  return g;
}

export function wheelchair() {
  const g = new THREE.Group();
  g.name = '轮椅';
  const halfTrack = .27, wheelRadius = .29, tire = .028;
  const rearY = wheelRadius + tire, rearZ = -.075;
  const casterRadius = .065, casterZ = .33;
  const rimRadius = wheelRadius - .019;

  put(g, cushion(.44, .06, .44, .018, MAT.fabricBlue), 0, .50, 0);
  put(g, cushion(.44, .46, .05, .016, MAT.fabricBlue), 0, .74, -.22);
  const axle = cyl(.014, halfTrack * 2, MAT.steel, 16);
  axle.name = '轮椅 · 后轮轴';
  axle.userData.keepSeparate = true;
  axle.rotation.z = Math.PI / 2;
  put(g, axle, 0, rearY, rearZ);

  for (const side of [-1, 1]) {
    const wheelX = side * halfTrack;
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(wheelRadius, tire, 12, 40), MAT.rubber);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(rimRadius, .009, 8, 40), MAT.aluminium);
    for (const ring of [wheel, rim]) {
      ring.rotation.y = Math.PI / 2;
      ring.castShadow = true;
      put(g, ring, wheelX, rearY, rearZ);
    }
    const hub = cyl(.033, .046, MAT.steel, 16);
    hub.rotation.z = Math.PI / 2;
    put(g, hub, wheelX, rearY, rearZ);
    // Radial spokes stay in the wheel plane; the axle ends inside the hubs.
    for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI / 6;
      const spoke = cyl(.0035, rimRadius, MAT.aluminium, 6);
      spoke.rotation.x = angle;
      put(g, spoke, wheelX, rearY + Math.cos(angle) * rimRadius / 2, rearZ + Math.sin(angle) * rimRadius / 2);
    }

    const frameX = side * .22;
    put(g, box(.028, .029, .57, MAT.steel), frameX, .183, .054);
    put(g, box(.034, .17, .042, MAT.steel), frameX, .254, rearZ);
    put(g, box(.030, .30, .035, MAT.steel), frameX, .326, .185);
    put(g, box(.029, .79, .032, MAT.steel), frameX, .577, -.218);
    put(g, box(.030, .26, .027, MAT.steel), frameX, .56, -.11);
    put(g, cushion(.058, .033, .34, .010, MAT.plasticDark), frameX, .695, -.018);
    put(g, box(.038, .034, .13, MAT.rubber), frameX, .966, -.274);

    const caster = cyl(casterRadius, .042, MAT.rubber, 24);
    caster.rotation.z = Math.PI / 2;
    put(g, caster, frameX, casterRadius, casterZ);
    for (const forkSide of [-1, 1])
      put(g, box(.012, .086, .032, MAT.steel), frameX + forkSide * .027, .102, casterZ);
    put(g, box(.066, .025, .046, MAT.steel), frameX, .145, casterZ);
    put(g, box(.031, .05, .035, MAT.steel), frameX, .172, casterZ);
    put(g, cushion(.125, .025, .14, .006, MAT.plasticDark), side * .163, .178, .335);
  }
  return finishEquipment(g);
}

export function scrubSink(options = {}) { return scrubStation(options); }

export function vanityBank(width, depth, count) {
  const g = new THREE.Group();
  g.name = '图纸盥洗台';
  put(g, box(width - .02, .64, depth - .04, MAT.laminate), 0, .32, 0);
  const top = new THREE.Shape();
  top.moveTo(-width / 2, -depth / 2);
  top.lineTo(width / 2, -depth / 2); top.lineTo(width / 2, depth / 2);
  top.lineTo(-width / 2, depth / 2); top.closePath();
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * width / count;
    const radius = Math.min(.225, width / count * .32);
    const hole = new THREE.Path();
    hole.absellipse(x, 0, radius * .90, radius * .90 * .82, 0, Math.PI * 2, true);
    top.holes.push(hole);
    washBowl(g, x, .82, 0, radius);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, .82, -.19), new THREE.Vector3(x, 1.04, -.19),
      new THREE.Vector3(x, 1.08, -.02), new THREE.Vector3(x, 1.01, .01),
    ]), 16, .012, 8), MAT.chrome));
  }
  const counter = new THREE.Mesh(new THREE.ExtrudeGeometry(top, { depth: .035, bevelEnabled: false }), MAT.corian);
  counter.rotation.x = -Math.PI / 2;
  counter.position.y = .77;
  g.add(counter);
  put(g, box(width, .80, .025, MAT.aluminium), 0, 1.36, -depth / 2 + .025);
  put(g, new THREE.Mesh(new THREE.PlaneGeometry(width - .04, .76), MAT.mirror), 0, 1.36, -depth / 2 + .04);
  return g;
}

export function crib() {
  const g = new THREE.Group();
  put(g, box(0.62, 0.06, 1.0, MAT.plasticWhite), 0, 0.72, 0);
  put(g, box(0.58, 0.08, 0.94, MAT.bedSheet), 0, 0.8, 0);
  for (const s of [-1, 1]) {
    put(g, box(0.05, 0.55, 0.05, MAT.plasticWhite), s * 0.3, 0.95, 0.48);
    put(g, box(0.05, 0.55, 0.05, MAT.plasticWhite), s * 0.3, 0.95, -0.48);
    put(g, box(0.04, 0.4, 1.0, MAT.glassFrost), s * 0.3, 1.0, 0);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    put(g, cyl(0.02, 0.7, MAT.chrome, 8), sx * 0.28, 0.36, sz * 0.45);
    const w = cyl(0.05, 0.03, MAT.rubber, 8);
    w.rotation.z = Math.PI / 2;
    put(g, w, sx * 0.28, 0.06, sz * 0.45);
  }
  return g;
}

/* ------------------------------------------------------------------ */
/* wayfinding furniture                                                */
/* ------------------------------------------------------------------ */

export function queueBarrier({ len = 2.4, color = MAT.fabricGrey } = {}) {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.95, 10), MAT.chrome);
    post.position.set(s * len / 2, 0.48, 0);
    g.add(post);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.04, 18), MAT.darkMetal);
    base.position.set(s * len / 2, 0.02, 0);
    g.add(base);
  }
  const belt = box(len, 0.06, 0.012, color, 0, 0.9, 0);
  g.add(belt);
  return g;
}

const kioskArtwork = new WeakCache();
const kioskFont = '"PingFang SC", "Microsoft YaHei", sans-serif';

function kioskPrint(key, width, height, draw, transparent = false) {
  const existing = kioskArtwork.get(key);
  if (existing) return existing;
  const material = new THREE.MeshBasicMaterial({ map: canvasTex(width, height, draw), toneMapped: false,
    transparent, depthWrite: !transparent });
  kioskArtwork.set(key, material);
  return material;
}

function kioskMenu(c, w, h, area, services) {
  c.fillStyle = '#edf4ef'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#245951'; c.fillRect(0, 0, w, 150);
  c.fillStyle = '#bfe2d6'; c.font = `500 24px ${kioskFont}`;
  c.fillText('丹阳市人民医院', 31, 46);
  c.fillStyle = '#fff'; c.font = `700 48px ${kioskFont}`;
  c.fillText('便民自助服务', 29, 113);
  c.fillStyle = '#2a5651'; c.font = `600 25px ${kioskFont}`;
  c.fillText('请选择办理事项', 29, 203);
  services.forEach(([label, detail], i) => {
    const x = 28 + i % 2 * 218, y = 227 + Math.floor(i / 2) * 129;
    c.fillStyle = i === 0 ? '#2a6c61' : '#fbfdfb'; c.fillRect(x, y, 206, 112);
    c.fillStyle = i === 0 ? '#a8d9c9' : '#8db9ac'; c.fillRect(x + 15, y + 19, 4, 72);
    c.fillStyle = i === 0 ? '#fff' : '#21534e'; c.font = `700 34px ${kioskFont}`;
    c.fillText(label, x + 31, y + 51);
    c.fillStyle = i === 0 ? '#def0e8' : '#52726d'; c.font = `500 22px ${kioskFont}`;
    c.fillText(detail, x + 31, y + 83);
  });
  c.fillStyle = '#52726d'; c.font = `500 21px ${kioskFont}`;
  c.fillText(`${area} · 自助服务区`, 29, 670);
}

const generalKioskServices = [['挂号', '就诊登记'], ['缴费', '门诊费用'], ['打印', '检验报告'],
  ['查询', '费用明细'], ['医保', '凭证服务'], ['指引', '院内导览']];

export function selfKiosk({ area = '急诊大厅', services = generalKioskServices } = {}) {
  const g = new THREE.Group();
  g.name = '自助服务终端';
  g.userData.selfKiosk = { area };
  for (const x of [-.197, .197]) for (const z of [-.15, .15])
    put(g, cyl(.029, .030, MAT.rubber, 14), x, .015, z);
  put(g, cushion(.556, .082, .492, .024, MAT.plasticGrey), 0, .069, -.009);
  put(g, cushion(.518, .895, .422, .030, MAT.plasticWhite), 0, .536, -.026);
  for (const side of [-1, 1]) {
    put(g, cushion(.030, .770, .249, .010, MAT.corianBlue), side * .250, .490, -.055);
    put(g, cushion(.013, .653, .022, .005, finish.teal), side * .267, .530, .054);
  }
  put(g, cushion(.474, .025, .025, .008, finish.teal), 0, .137, .185);

  const housing = new THREE.Group();
  housing.position.set(0, 1.321, .016);
  housing.rotation.x = -.104;
  g.add(housing);
  put(housing, cushion(.536, .748, .146, .037, MAT.plasticWhite), 0, 0, 0);
  put(housing, cushion(.487, .667, .030, .009, MAT.black), 0, -.005, .076);
  const menu = kioskPrint(JSON.stringify([area, services]), 480, 720, (c, w, h) => kioskMenu(c, w, h, area, services));
  const display = new THREE.Mesh(new THREE.PlaneGeometry(.426, .639), menu);
  display.name = '自助终端 · 竖屏';
  put(housing, display, 0, -.005, .092);
  put(housing, cushion(.058, .010, .009, .003, MAT.black), 0, .349, .067);

  put(g, cushion(.534, .065, .257, .021, MAT.plasticWhite), 0, .962, .120);
  for (const [x, material] of [[-.162, MAT.screen], [0, MAT.plasticDark], [.162, finish.panel]])
    put(g, cushion(.106, .010, .087, .005, material), x, .995, .165);
  put(g, box(.070, .004, .003, MAT.plasticGrey), 0, 1.001, .178);
  put(g, box(.050, .005, .010, finish.teal), .162, 1.001, .178);
  put(g, cushion(.207, .038, .029, .007, MAT.plasticDark), 0, .875, .189);
  put(g, box(.166, .013, .004, MAT.black), 0, .878, .205);
  put(g, box(.154, .007, .010, MAT.aluminium), 0, .859, .206);

  put(g, cushion(.455, .520, .020, .006, finish.panel), 0, .512, .186);
  put(g, cushion(.424, .488, .009, .003, MAT.plasticWhite), 0, .512, .198);
  const logo = hospitalLogo();
  logo.scale.setScalar(.36);
  put(g, logo, 0, .612, .209);
  const nameplate = kioskPrint('hospital-name', 640, 208, (c, w) => {
    c.textAlign = 'center';
    c.fillStyle = '#234e46'; c.font = `700 66px ${kioskFont}`;
    c.fillText('丹阳市人民医院', w / 2, 86);
    c.fillStyle = '#526f66'; c.font = '600 22px sans-serif';
    c.fillText('DANYANG PEOPLE’S HOSPITAL', w / 2, 135);
  }, true);
  const name = new THREE.Mesh(new THREE.PlaneGeometry(.396, .1287), nameplate);
  name.name = '自助终端 · 丹阳市人民医院';
  put(g, name, 0, .439, .204);
  return finishEquipment(g);
}

export function noticeBoard({ w = 1.6, h = 1.0, title = '院内公告' } = {}) {
  const tex = canvasTex(640, 400, (c, cw, ch) => {
    c.fillStyle = '#fbfcfb';
    c.fillRect(0, 0, cw, ch);
    c.fillStyle = '#0f6f9c';
    c.fillRect(0, 0, cw, 54);
    c.fillStyle = '#fff';
    c.font = '600 26px "PingFang SC",sans-serif';
    c.fillText(title, 22, 36);
    const items = ['门诊时间：07:45 — 17:00', '急诊 24 小时开放', '住院探视：14:00 — 20:00', '检验报告自助打印 · 一层大厅', '投诉与建议：0511-8******'];
    c.fillStyle = '#375a6b';
    c.font = '400 22px "PingFang SC",sans-serif';
    items.forEach((t, i) => c.fillText(t, 22, 105 + i * 42));
    c.strokeStyle = 'rgba(15,111,156,0.2)';
    c.lineWidth = 1;
    for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(20, 120 + i * 42); c.lineTo(cw - 20, 120 + i * 42); c.stroke(); }
  });
  const g = new THREE.Group();
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
  p.position.z = 0.022;
  g.add(p);
  g.add(box(w + 0.06, h + 0.06, 0.03, MAT.aluminium));
  return g;
}

export function supplyTrolley() {
  const g = new THREE.Group();
  g.userData.supplyTrolley = true;
  put(g, box(0.7, 0.06, 0.5, MAT.plasticWhite), 0, 0.8, 0);
  put(g, box(0.66, 0.3, 0.46, MAT.plasticGrey), 0, 0.62, 0);
  // Four continuous posts carry the cabinet and worktop down to the caster
  // stems. The old centre stub left all four wheels detached from the body.
  put(g, box(.62, .035, .44, MAT.steel), 0, .23, 0);
  for (let i = 0; i < 3; i++) put(g, box(0.2, 0.16, 0.3, [MAT.bedSheet, MAT.plasticWhite, MAT.fabricTeal][i]), -0.2 + i * 0.2, 0.9, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * .28, z = sz * .20;
    put(g, cyl(.016, .65, MAT.chrome, 12), x, .465, z);
    put(g, cyl(.019, .06, MAT.steel, 12), x, .12, z);
    for (const side of [-1, 1]) put(g, box(.009, .075, .05, MAT.steel), x + side * .024, .08, z);
    const axle = cyl(.009, .066, MAT.chrome, 10);
    axle.rotation.z = Math.PI / 2;
    put(g, axle, x, .05, z);
    const w = cyl(0.05, 0.03, MAT.rubber, 12);
    w.rotation.z = Math.PI / 2;
    put(g, w, x, .05, z);
  }
  return g;
}

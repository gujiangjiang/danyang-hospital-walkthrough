import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MAT, canvasTex, signTexture, signMaterial } from './materials.js';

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

export function computer({ scale = 1 } = {}) {
  const g = new THREE.Group();
  const m = scrMat(emrTexture(), 0.8);
  put(g, box(0.52, 0.32, 0.03, m, 0, 0.32, 0), 0, 0, 0);
  put(g, box(0.55, 0.35, 0.035, MAT.plasticDark), 0, 0.32, -0.018);
  const neck = box(0.05, 0.16, 0.05, MAT.plasticDark);
  put(g, neck, 0, 0.12, -0.04);
  put(g, box(0.26, 0.02, 0.16, MAT.plasticDark), 0, 0.04, -0.02);
  put(g, box(0.42, 0.014, 0.14, MAT.plasticGrey), 0, 0.02, 0.24);
  put(g, box(0.06, 0.025, 0.1, MAT.plasticGrey), 0, 0.02, 0.34);
  g.scale.setScalar(scale);
  return g;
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

export function benchRow(n = 4, { color = MAT.fabricTeal } = {}) {
  const g = new THREE.Group();
  const seatW = 0.52;
  for (let i = 0; i < n; i++) {
    put(g, box(seatW - 0.05, 0.07, 0.44, color), (i - (n - 1) / 2) * seatW, 0.45, 0);
    put(g, box(seatW - 0.05, 0.4, 0.06, color), (i - (n - 1) / 2) * seatW, 0.68, -0.19);
  }
  const len = n * seatW;
  put(g, box(len, 0.05, 0.06, MAT.aluminium), 0, 0.28, 0.16);
  for (const s of [-1, 1]) {
    put(g, box(0.06, 0.44, 0.5, MAT.aluminium), s * (len / 2 - 0.03), 0.22, 0);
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

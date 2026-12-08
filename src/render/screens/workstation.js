import { canvasTex } from '../materials/canvas-texture.js';

let emrTex = null;

export function emrTexture() {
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

export function imagingTexture(modality) {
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

export function pharmacyTexture() {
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

import { canvasTex } from '../materials/canvas-texture.js';

let vitalsTex = null;

export function vitalsTexture() {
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

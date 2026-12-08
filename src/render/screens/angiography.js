import * as THREE from 'three';
import { canvasTex } from '../materials/canvas-texture.js';

let imageMaterial;

export function angiographyMaterial() {
  if (imageMaterial) return imageMaterial;
  const map = canvasTex(1024, 640, (g, w, h) => {
    g.fillStyle = '#101b22'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#b6d7d9'; g.font = '600 22px "PingFang SC",sans-serif';
    g.fillText('DSA  ·  血管造影', 24, 36);
    g.font = '16px monospace'; g.fillText('SIMULATION   15 fps   72 kV', 690, 35);
    // A branching vessel tree with tapered distal branches, rather than a
    // set of parallel curves. Both panels are synthetic demonstration images.
    const vessels = [
      [8, 436, 8, 355, -30, 304, -11, 224, 10],
      [-11, 224, 3, 169, 43, 135, 52, 67, 8],
      [-11, 224, -52, 195, -84, 170, -146, 164, 7],
      [-35, 208, -74, 213, -126, 205, -193, 222, 4],
      [-82, 181, -115, 147, -130, 100, -167, 80, 3],
      [-128, 166, -160, 154, -177, 123, -196, 118, 2],
      [-109, 208, -139, 242, -165, 258, -180, 280, 2.5],
      [8, 187, 48, 178, 99, 167, 159, 176, 6],
      [71, 174, 104, 149, 143, 125, 176, 88, 3],
      [115, 171, 150, 196, 177, 210, 199, 235, 2],
      [47, 104, 18, 86, 14, 55, 24, 25, 3],
      [51, 111, 83, 99, 96, 67, 119, 51, 3],
    ];
    for (let panel = 0; panel < 2; panel++) {
      const x = 24 + panel * 500;
      const gradient = g.createRadialGradient(x + 240, 310, 35, x + 240, 310, 300);
      gradient.addColorStop(0, '#b5b9b8'); gradient.addColorStop(1, '#565e60');
      g.fillStyle = gradient; g.fillRect(x, 64, 476, 496);
      g.save(); g.translate(x + 235, 100); g.scale(panel ? -.93 : 1, 1);
      for (const [a, b, c, d, e, f, endX, endY, width] of vessels) {
        g.strokeStyle = panel ? '#253035' : '#222a2d'; g.lineWidth = width; g.lineCap = 'round';
        g.beginPath(); g.moveTo(a, b); g.bezierCurveTo(c, d, e, f, endX, endY); g.stroke();
      }
      g.restore();
      g.fillStyle = '#e7ecea'; g.font = '17px monospace'; g.fillText(panel ? 'ROADMAP' : 'LIVE', x + 12, 90);
      g.strokeStyle = '#e7ecea'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x + 445, 140); g.lineTo(x + 445, 490); g.stroke();
      for (let i = 0; i <= 14; i++) { g.beginPath(); g.moveTo(x + 437, 140 + i * 25); g.lineTo(x + 445, 140 + i * 25); g.stroke(); }
    }
    g.fillStyle = '#80dab0'; g.font = '18px monospace'; g.fillText('ECG   72 bpm', 28, 603);
    g.strokeStyle = '#80dab0'; g.lineWidth = 2; g.beginPath();
    for (let x = 230; x < 770; x++) {
      const t = x % 110;
      const y = t < 44 ? 0 : t < 48 ? -7 : t < 52 ? 24 : t < 56 ? -18 : t < 61 ? 3 : 0;
      g.lineTo(x, 597 + y);
    }
    g.stroke(); g.fillStyle = '#d6e4df'; g.fillText('REF / LIVE', 835, 603);
  });
  imageMaterial = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  return imageMaterial;
}

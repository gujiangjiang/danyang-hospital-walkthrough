import * as THREE from 'three';
import { canvasTex } from '../materials/canvas-texture.js';

export function touchDisplay() {
  const map = canvasTex(256, 368, (g, w, h) => {
    g.fillStyle = '#eef4f6'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1b3d54'; g.fillRect(0, 0, w, 48);
    g.fillStyle = '#f1f6f7'; g.font = '600 17px sans-serif'; g.fillText('SOMATOM', 13, 31);
    g.fillStyle = '#c3d5dd'; g.fillRect(21, 68, 116, 244);
    g.fillStyle = '#e2ebee'; g.fillRect(28, 80, 102, 220);
    g.fillStyle = '#93aab3'; g.beginPath(); g.arc(79, 112, 13, 0, Math.PI * 2); g.fill();
    g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#93aab3'; g.lineWidth = 23;
    g.beginPath(); g.moveTo(79, 143); g.lineTo(79, 202); g.stroke();
    g.lineWidth = 12;
    for (const side of [-1, 1]) {
      g.beginPath(); g.moveTo(79, 149); g.lineTo(79 + side * 24, 195); g.stroke();
      g.beginPath(); g.moveTo(79, 200); g.lineTo(79 + side * 11, 267); g.stroke();
    }
    g.strokeStyle = '#37a3a2'; g.lineWidth = 3; g.strokeRect(44, 148, 69, 53);
    for (const y of [84, 126, 168, 210, 252]) {
      g.fillStyle = '#d6e3e7'; g.fillRect(151, y, 90, 28);
      g.fillStyle = '#93aeb8'; g.fillRect(160, y + 11, 47, 6);
    }
    g.fillStyle = '#32877c'; g.fillRect(13, 327, 230, 28);
    g.fillStyle = '#ffffff'; g.fillText('POSITIONING', 22, 347);
  });
  return new THREE.MeshBasicMaterial({ map, toneMapped: false });
}

import * as THREE from 'three';
import { canvasTex } from '../materials/canvas-texture.js';

let vitals;

export function surgicalVitalsMaterial() {
  if (vitals) return vitals;
  const map = canvasTex(768, 480, (g, w, h) => {
    g.fillStyle = '#081e29'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#cadfe4'; g.font = '24px "PingFang SC",sans-serif'; g.fillText('麻醉监护', 24, 38);
    for (const [row, color] of ['#6df3aa', '#70d9f5', '#f0d38b'].entries()) {
      g.fillStyle = color; g.font = '600 57px monospace'; g.fillText(['72', '99', '118/76'][row], 530, 125 + row * 140);
      g.font = '20px sans-serif'; g.fillText(['ECG II', 'SpO2', 'NIBP'][row], 26, 76 + row * 140);
      g.strokeStyle = color; g.lineWidth = 3; g.beginPath();
      for (let x = 24; x < 495; x++) {
        const t = x % 105;
        const pulse = row === 0 ? -32 * Math.exp(-((t - 49) ** 2) / 7) + 13 * Math.exp(-((t - 55) ** 2) / 9)
          : row === 1 ? Math.sin(x / 17) * 12 : Math.sin(x / 47) * 9;
        const y = 125 + row * 140 + pulse; if (x === 24) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
  });
  vitals = new THREE.MeshBasicMaterial({ map, toneMapped: false }); return vitals;
}

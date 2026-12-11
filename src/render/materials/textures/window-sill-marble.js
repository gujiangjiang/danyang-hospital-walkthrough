import * as THREE from 'three';
import { canvasTex } from '../canvas-texture.js';

export function windowSillMarble() {
  const map = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#f3f1eb';
    g.fillRect(0, 0, w, h);
    for (let i = -2; i < 7; i++) {
      g.beginPath();
      for (let y = 0; y <= h; y += 4) {
        const x = i * 139 + y * .52 + Math.sin(y / 87 + i * 1.3) * 19
          + Math.sin(y / 29 + i) * 4;
        if (!y) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.strokeStyle = 'rgba(147,148,140,.09)'; g.lineWidth = 6; g.stroke();
      g.strokeStyle = 'rgba(147,148,140,.22)'; g.lineWidth = 1.1; g.stroke();
    }
  }, { repeat: [1 / 1.2, 1 / 1.2] });
  const material = new THREE.MeshStandardMaterial({ map, roughness: .24 });
  material.name = '分诊窗台 · 浅色整板大理石';
  return material;
}

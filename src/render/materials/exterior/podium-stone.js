import * as THREE from 'three';
import { canvasTex } from '../canvas-texture.js';

export function podiumStoneMaterial() {
  const marble = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#b6b9b3'; g.fillRect(0, 0, w, h);
    for (let i = -2; i < 7; i++) {
      g.beginPath();
      for (let y = 0; y <= h; y += 4) {
        const x = i * 137 + y * .48 + Math.sin(y / 83 + i * 1.7) * 22
          + Math.sin(y / 27 + i) * 4;
        if (y === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.strokeStyle = 'rgba(139,135,123,.10)'; g.lineWidth = 7; g.stroke();
      g.strokeStyle = 'rgba(139,135,123,.16)'; g.lineWidth = 1.2; g.stroke();
    }
    g.strokeStyle = '#92988f'; g.lineWidth = 2.2;
    g.strokeRect(0, 0, w, h);
  }, { repeat: [1 / 1.2, 1 / .6] });
  const stone = new THREE.MeshStandardMaterial({ color: 0xc0c3bc, map: marble, roughness: .64, metalness: 0 });
  stone.name = '外立面大理石';
  return stone;
}

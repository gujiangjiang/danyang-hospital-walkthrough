import { canvasTex } from '../canvas-texture.js';

export function createUpholsteryTexture() {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#5c7a86';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3000; i++) {
      g.fillStyle = `rgba(255,255,255,${Math.random() * 0.12})`;
      g.fillRect(Math.random() * w, Math.random() * h, 1, 1);
    }
  });
}

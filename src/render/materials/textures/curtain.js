import { canvasTex } from '../canvas-texture.js';

export function createCurtainTexture() {
  return canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#dfe8ec';
    g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 6) {
      g.fillStyle = `rgba(170,190,200,${0.08 + Math.random() * 0.12})`;
      g.fillRect(x, 0, 3, h);
    }
  });
}

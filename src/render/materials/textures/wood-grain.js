import { canvasTex } from '../canvas-texture.js';
import { textureNoise } from './texture-noise.js';

export function createWoodGrainTexture() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#b98a5e';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      g.strokeStyle = `rgba(120,80,48,${0.1 + Math.random() * 0.2})`;
      g.lineWidth = 1 + Math.random() * 2;
      g.beginPath();
      const y = Math.random() * h;
      g.moveTo(0, y);
      g.bezierCurveTo(w * 0.4, y + 6, w * 0.7, y - 5, w, y + 2);
      g.stroke();
    }
    textureNoise(g, 10, 0);
  });
}

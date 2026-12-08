import { canvasTex } from '../canvas-texture.js';
import { textureNoise } from './texture-noise.js';

// large format stone for the public halls
export function createHallStoneTexture() {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#e8e6e1';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) {
      g.fillStyle = `rgba(${200 + Math.random() * 40 | 0},${198 + Math.random() * 40 | 0},${190 + Math.random() * 40 | 0},0.5)`;
      g.fillRect(Math.random() * w, Math.random() * h, Math.random() * 5, Math.random() * 5);
    }
    g.strokeStyle = 'rgba(160,158,150,0.55)';
    g.lineWidth = 2;
    g.strokeRect(1, 1, w / 2 - 2, h / 2 - 2);
    g.strokeRect(w / 2 + 1, 1, w / 2 - 2, h / 2 - 2);
    g.strokeRect(1, h / 2 + 1, w / 2 - 2, h / 2 - 2);
    g.strokeRect(w / 2 + 1, h / 2 + 1, w / 2 - 2, h / 2 - 2);
    textureNoise(g, 8, 0.02);
  });
}

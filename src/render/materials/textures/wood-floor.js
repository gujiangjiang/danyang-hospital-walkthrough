import { canvasTex } from '../canvas-texture.js';
import { textureNoise } from './texture-noise.js';

// clinic / ward vinyl with a warm wood look
export function createWoodFloorTexture() {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#c9a882';
    g.fillRect(0, 0, w, h);
    const plank = h / 6;
    for (let i = 0; i < 6; i++) {
      const y = i * plank;
      const tone = 0.92 + Math.random() * 0.16;
      g.fillStyle = `rgba(${190 * tone | 0},${152 * tone | 0},${110 * tone | 0},1)`;
      g.fillRect(0, y, w, plank - 1.5);
      g.strokeStyle = 'rgba(120,88,58,0.35)';
      g.lineWidth = 1;
      for (let k = 0; k < 26; k++) {
        g.beginPath();
        const yy = y + Math.random() * plank;
        g.moveTo(0, yy);
        g.bezierCurveTo(w * 0.3, yy + 3, w * 0.6, yy - 3, w, yy + 1);
        g.stroke();
      }
    }
    textureNoise(g, 12, 0.02);
  });
}

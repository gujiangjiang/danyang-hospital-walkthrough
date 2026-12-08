import { canvasTex } from '../canvas-texture.js';
import { textureNoise } from './texture-noise.js';

// acoustic ceiling tile grid
export function createAcousticCeilingTexture() {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#f4f6f5';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5000; i++) {
      g.fillStyle = `rgba(190,196,194,${Math.random() * 0.25})`;
      g.fillRect(Math.random() * w, Math.random() * h, 1.6, 1.6);
    }
    g.strokeStyle = '#c8cfce';
    g.lineWidth = 3;
    g.strokeRect(0, 0, w, h);
    textureNoise(g, 5, 0);
  });
}

import { canvasTex } from '../canvas-texture.js';
import { textureNoise } from './texture-noise.js';

// seamless epoxy for theatres / ICU
export function createEpoxyTexture() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#cfdcdc';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 300; i++) {
      g.fillStyle = `rgba(255,255,255,${Math.random() * 0.2})`;
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    textureNoise(g, 6, 0.01);
  });
}

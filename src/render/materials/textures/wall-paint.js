import { canvasTex } from '../canvas-texture.js';
import { textureNoise } from './texture-noise.js';

export function createWallPaintTexture() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#f7f8f6';
    g.fillRect(0, 0, w, h);
    textureNoise(g, 5, 0.005);
  });
}

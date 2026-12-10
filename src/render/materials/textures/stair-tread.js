import { canvasTex } from '../canvas-texture.js';
import { textureNoise } from './texture-noise.js';

// One full-width ceramic slab per tread, without hall-floor grout lines.
export function createStairTreadTexture() {
  return canvasTex(512, 128, (g, w, h) => {
    g.fillStyle = '#e8e6e1';
    g.fillRect(0, 0, w, h);
    textureNoise(g, 4, 0);
  });
}

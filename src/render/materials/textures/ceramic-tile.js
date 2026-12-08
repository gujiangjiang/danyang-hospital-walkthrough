import { canvasTex } from '../canvas-texture.js';
import { textureNoise } from './texture-noise.js';
import { drawTileGrid } from './tile-grid.js';

// ceramic wall tile for WCs
export function createCeramicTileTexture() {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#f2f5f4';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(170,185,185,0.7)';
    g.lineWidth = 2;
    drawTileGrid(g, w, h, 4);
    textureNoise(g, 5, 0);
  });
}

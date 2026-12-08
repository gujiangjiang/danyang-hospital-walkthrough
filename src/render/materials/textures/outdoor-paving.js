import { canvasTex } from '../canvas-texture.js';
import { textureNoise } from './texture-noise.js';
import { drawTileGrid } from './tile-grid.js';

// outdoor paving
export function createOutdoorPavingTexture() {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#b9b6ae';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(120,118,110,0.6)';
    g.lineWidth = 2;
    drawTileGrid(g, w, h, 4);
    textureNoise(g, 16, 0.03);
  }, { repeat: [1, 1] });
}

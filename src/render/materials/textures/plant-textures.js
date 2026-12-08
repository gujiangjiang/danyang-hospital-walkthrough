import { canvasTex } from '../canvas-texture.js';
import { textureNoise } from './texture-noise.js';

const LEAF_COLORS = [
  ['#294938', '#496d49', '#678c58'],
  ['#345637', '#55774a', '#71975c'],
  ['#3a5b33', '#61844a', '#82a65f'],
  ['#4a6d39', '#739450', '#98b96c'],
];
export const LEAF_SWATCHES = LEAF_COLORS.length;

export function createLeafTexture() {
  return canvasTex(512, 256, (g, w, h) => {
    const tile = w / LEAF_SWATCHES;
    for (const [index, [edge, face, vein]] of LEAF_COLORS.entries()) {
      const x = index * tile, middle = x + tile / 2;
      const shade = g.createLinearGradient(x, 0, x + tile, 0);
      shade.addColorStop(0, edge);
      shade.addColorStop(.36, face);
      shade.addColorStop(.59, face);
      shade.addColorStop(1, edge);
      g.fillStyle = shade;
      g.fillRect(x, 0, tile, h);

      g.strokeStyle = vein;
      g.globalAlpha = .42;
      g.lineWidth = 1.3;
      g.beginPath();
      g.moveTo(middle, h * .985);
      g.quadraticCurveTo(middle - 1.8, h * .55, middle, h * .019);
      g.stroke();
      g.globalAlpha = .29;
      g.lineWidth = .69;
      for (let i = 0; i < 8; i++) for (const side of [-1, 1]) {
        const y = h * (.91 - i * .098 + side * .010);
        g.beginPath();
        g.moveTo(middle - .8, y);
        g.quadraticCurveTo(middle + side * tile * .32, y - h * .049,
          middle + side * tile * .47, y - h * .144);
        g.stroke();
      }
      g.globalAlpha = 1;
    }
    textureNoise(g, 9, 0);
  });
}

export function createPlantSoilTexture() {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#43382e';
    g.fillRect(0, 0, w, h);
    const tones = ['#30281f', '#5d4c39', '#77644d', '#998875'];
    for (let i = 0; i < 520; i++) {
      g.fillStyle = tones[i % tones.length];
      g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3.4, .5 + Math.random() * 1.6);
    }
    textureNoise(g, 19, 0);
  });
}

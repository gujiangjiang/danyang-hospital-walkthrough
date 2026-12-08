import { canvasTex } from '../canvas-texture.js';
import { textureNoise } from './texture-noise.js';

// polished terrazzo / vinyl sheet used through the public corridors
export function createTerrazzoTexture() {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#dfe4e3';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const r = Math.random() * 2.6 + 0.4;
      const c = ['#c6ccc9', '#eef1ef', '#b9c3c1', '#d2d8d5', '#a9b4b2'][(Math.random() * 5) | 0];
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(x, y, r, r * (0.5 + Math.random()), Math.random() * 3, 0, 7);
      g.fill();
    }
    g.strokeStyle = 'rgba(150,160,158,0.45)';
    g.lineWidth = 1.4;
    for (let i = 0; i <= 4; i++) {
      g.beginPath();
      g.moveTo(0, (i * h) / 4);
      g.lineTo(w, (i * h) / 4);
      g.moveTo((i * w) / 4, 0);
      g.lineTo((i * w) / 4, h);
      g.stroke();
    }
    textureNoise(g, 9, 0.02);
  }, { repeat: [1, 1] });
}

import { canvasTex } from '../canvas-texture.js';

export function createBrushedSteelTexture() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#c9cfd2';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) {
      g.strokeStyle = `rgba(255,255,255,${Math.random() * 0.25})`;
      g.beginPath();
      const y = Math.random() * h;
      g.moveTo(0, y);
      g.lineTo(w, y + (Math.random() - 0.5) * 2);
      g.stroke();
    }
  });
}

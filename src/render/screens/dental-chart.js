import { canvasTex } from '../materials/canvas-texture.js';

let dentalTex;

export function dentalTexture() {
  if (dentalTex) return dentalTex;
  dentalTex = canvasTex(512, 320, (ctx, w, h) => {
    ctx.fillStyle = '#edf6f8'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#185273'; ctx.fillRect(0, 0, w, 46);
    ctx.fillStyle = '#fff'; ctx.font = '600 23px "PingFang SC",sans-serif';
    ctx.fillText('口腔检查 · 牙位示意', 20, 32);
    for (const side of [-1, 1]) for (let i = 0; i < 14; i++) {
      const angle = (i / 13 - .5) * Math.PI * .85;
      const x = w / 2 + Math.sin(angle) * 174, y = 172 + side * Math.cos(angle) * 72;
      ctx.save(); ctx.translate(x, y); ctx.rotate(-side * angle);
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#78a6bb'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(-12, -16, 24, 32, 7); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    ctx.fillStyle = '#38708b'; ctx.font = '18px "PingFang SC",sans-serif';
    ctx.fillText('综合治疗单元', 191, 180);
    ctx.fillStyle = '#6194a5'; ctx.fillRect(26, 286, 460, 3);
  });
  return dentalTex;
}

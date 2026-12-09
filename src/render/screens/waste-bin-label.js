import { canvasTex } from '../materials/canvas-texture.js';

export function wasteBinLabel(medical) {
  return canvasTex(384, 320, (ctx, w, h) => {
    ctx.fillStyle = medical ? '#ffe18a' : '#e3ebed';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = ctx.strokeStyle = medical ? '#352a13' : '#203039';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (medical) {
      ctx.font = '158px Arial, "Apple Symbols", "Segoe UI Symbol", sans-serif';
      ctx.fillText('☣\uFE0E', w / 2, 99);
    } else {
      ctx.lineWidth = 13;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(144, 75); ctx.lineTo(151, 166); ctx.lineTo(233, 166); ctx.lineTo(240, 75);
      ctx.moveTo(132, 66); ctx.lineTo(252, 66);
      ctx.moveTo(172, 65); ctx.lineTo(172, 47); ctx.lineTo(212, 47); ctx.lineTo(212, 65);
      for (const x of [179, 205]) {
        ctx.moveTo(x, 99); ctx.lineTo(x, 142);
      }
      ctx.stroke();
    }
    const font = '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
    ctx.font = `700 61px ${font}`;
    ctx.fillText(medical ? '医疗废物' : '生活垃圾', w / 2, 222);
    ctx.font = '600 25px Arial, sans-serif';
    ctx.fillText(medical ? 'MEDICAL WASTE' : 'GENERAL WASTE', w / 2, h - 41);
  });
}

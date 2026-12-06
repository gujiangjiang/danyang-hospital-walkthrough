import * as THREE from 'three';
import { canvasTex } from './materials.js';
import { drawIcon } from './icons.js';
import { WeakCache } from './resources.js';

export const FLOOR_COLORS = { teal: '#007f8b', green: '#499842', red: '#bd3546' };
const materials = new WeakCache();
const FONT = '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';

function text(ctx, label, x, y, size, width, weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  while (ctx.measureText(label).width > width && size > 20) ctx.font = `${weight} ${--size}px ${FONT}`;
  ctx.fillText(label, x, y);
}

function overviewTexture(ctx, w, h, spec) {
  const color = FLOOR_COLORS[spec.theme];
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(12, 100, w - 24, h - 112, 42); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.roundRect(27, 115, w - 54, h - 142, 32); ctx.stroke();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.5)';
  ctx.beginPath(); ctx.roundRect(39, 127, w - 78, h - 166, 23); ctx.stroke();
  // An arrow projects beyond the rounded card, like the hospital's entrance
  // stickers. Each row can override it at a junction with several directions.
  drawIcon(ctx, `arrow-${spec.direction}`, w / 2, 86, 200, color);
  drawIcon(ctx, `arrow-${spec.direction}`, w / 2, 86, 134, '#ffffff');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffffff';
  text(ctx, spec.title, w / 2, 202, 53, w - 100);
  ctx.fillStyle = 'rgba(255,255,255,.65)'; ctx.fillRect(69, 264, w - 138, 2);
  const rowHeight = (h - 338) / spec.items.length;
  for (const [i, item] of spec.items.entries()) {
    const y = 302 + rowHeight * (i + .5);
    drawIcon(ctx, `arrow-${item.direction ?? spec.direction}`, 88, y, 59);
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'left';
    text(ctx, item.label, 132, y - (item.note ? 18 : 0), 57, w - 183);
    if (item.note) text(ctx, item.note, 132, y + 48, 32, w - 183, 500);
  }
}

function arrowTexture(ctx, w, h, spec) {
  const color = FLOOR_COLORS[spec.theme];
  ctx.beginPath();
  ctx.moveTo(256, 23); ctx.lineTo(487, 231); ctx.quadraticCurveTo(501, 244, 488, 259);
  ctx.lineTo(464, 284); ctx.lineTo(402, 230); ctx.lineTo(402, 839);
  ctx.quadraticCurveTo(402, 996, 256, 996); ctx.quadraticCurveTo(110, 996, 110, 839);
  ctx.lineTo(110, 230); ctx.lineTo(48, 284); ctx.lineTo(24, 259);
  ctx.quadraticCurveTo(11, 244, 25, 231); ctx.closePath();
  ctx.fillStyle = color; ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 26; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 12; ctx.stroke();
  for (const [y, ink] of [[139, '#ffffff'], [197, '#ffd360']]) {
    ctx.strokeStyle = ink; ctx.lineWidth = 23; ctx.lineJoin = 'miter';
    ctx.beginPath(); ctx.moveTo(184, y + 30); ctx.lineTo(256, y - 29); ctx.lineTo(328, y + 30); ctx.stroke();
  }
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const vertical = spec.labels.every(label => /^[\u3400-\u9fff]+$/.test(label));
  if (vertical) {
    // Traditional Chinese columns read from right to left. Keep glyphs square,
    // including the half-resolution touch texture, instead of squeezing words.
    const rows = Math.max(...spec.labels.map(label => label.length));
    const size = Math.min(spec.labels.length > 1 ? 89 : 106, 475 / rows);
    for (const [column, label] of spec.labels.entries()) {
      const x = w / 2 + ((spec.labels.length - 1) / 2 - column) * 119;
      for (const [row, glyph] of [...label].entries())
        text(ctx, glyph, x, 337 + (row + .5) * (475 / rows), size, 112);
    }
  } else {
    for (const [i, label] of spec.labels.entries())
      text(ctx, label, w / 2, 409 + i * 155, 88, 252);
  }
  if (spec.note) text(ctx, spec.note, w / 2, 888, 45, 248, 600);
}

export function floorDecalMaterial(kind, spec) {
  const { theme, title, direction, items, labels, note } = spec;
  const key = `${kind}:${JSON.stringify({ theme, title, direction, items, labels, note })}`;
  let material = materials.get(key);
  if (!material) {
    const map = kind === 'overview'
      ? canvasTex(800, 960, (ctx, w, h) => overviewTexture(ctx, w, h, spec), { aniso: 16 })
      : canvasTex(512, 1024, (ctx, w, h) => arrowTexture(ctx, w, h, spec), { aniso: 16 });
    map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
    material = new THREE.MeshBasicMaterial({ map, alphaTest: .45, depthWrite: false, toneMapped: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -12 });
    materials.set(key, material);
  }
  return material;
}

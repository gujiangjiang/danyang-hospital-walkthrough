import * as THREE from 'three';
import { canvasTex } from '../../render/materials/canvas-texture.js';
import { drawIcon } from '../../ui/icons.js';
import { WeakCache } from '../../render/resources.js';

export const FLOOR_COLORS = { teal: '#007f8b', green: '#499842', red: '#bd3546' };
// Match the reference clinic card's 1.29 × 1.30 m body, reserving the same
// 0.16 m arrow reach and 0.025 m margin on every side for all directions.
const OVERVIEW_CARD = [1.29, 1.30];
export const FLOOR_OVERVIEW_SIZE = [1.66, 1.67];
const materials = new WeakCache();
const FONT = '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';

function text(ctx, label, x, y, size, width, weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  while (ctx.measureText(label).width > width && size > 20) ctx.font = `${weight} ${--size}px ${FONT}`;
  ctx.fillText(label, x, y);
}

function overviewTexture(ctx, w, h, spec) {
  const color = FLOOR_COLORS[spec.theme], unit = w / spec.size[0];
  const reach = .16 * unit;
  const width = OVERVIEW_CARD[0] * unit, height = OVERVIEW_CARD[1] * unit;
  const x = (w - width) / 2, y = (h - height) / 2;
  const radius = .065 * unit, middleX = x + width / 2, middleY = y + height / 2;
  const neck = .035 * unit, head = .09 * unit, shoulder = reach * .32;
  // Trace the card and its projecting arrow as one silhouette. The white
  // border follows the arrow instead of crossing its stem or arrowhead.
  const tab = (cx, cy, nx, ny, tx, ty) => {
    for (const [across, out] of [[-neck, 0], [-neck, shoulder], [-head, shoulder],
      [0, reach], [head, shoulder], [neck, shoulder], [neck, 0]])
      ctx.lineTo(cx + tx * across + nx * out, cy + ty * across + ny * out);
  };
  ctx.beginPath(); ctx.moveTo(x + radius, y);
  if (spec.direction === 'up') tab(middleX, y, 0, -1, 1, 0);
  ctx.lineTo(x + width - radius, y); ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  if (spec.direction === 'right') tab(x + width, middleY, 1, 0, 0, 1);
  ctx.lineTo(x + width, y + height - radius); ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  if (spec.direction === 'down') tab(middleX, y + height, 0, 1, -1, 0);
  ctx.lineTo(x + radius, y + height); ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  if (spec.direction === 'left') tab(x, middleY, -1, 0, 0, -1);
  ctx.lineTo(x, y + radius); ctx.quadraticCurveTo(x, y, x + radius, y); ctx.closePath();
  ctx.fillStyle = color; ctx.fill();
  ctx.lineJoin = 'round'; ctx.strokeStyle = color; ctx.lineWidth = .026 * unit; ctx.stroke();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = .009 * unit; ctx.stroke();
  const [nx, ny] = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] }[spec.direction];
  const arrowX = nx ? middleX + nx * width / 2 : middleX;
  const arrowY = ny ? middleY + ny * height / 2 : middleY;
  drawIcon(ctx, `arrow-${spec.direction}`, arrowX + nx * .057 * unit, arrowY + ny * .057 * unit, .22 * unit);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffffff';
  text(ctx, spec.title, middleX, y + .13 * unit, .112 * unit, width - .16 * unit);
  ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(x + .075 * unit, y + .235 * unit, width - .15 * unit, .0025 * unit);
  const contentHeight = spec.items.reduce((total, item) => total + (item.note ? .34 : .25), 0);
  const rowSpace = (OVERVIEW_CARD[1] - .37 - contentHeight) / spec.items.length;
  let top = y + .29 * unit;
  for (const item of spec.items) {
    const rowHeight = ((item.note ? .34 : .25) + rowSpace) * unit, rowY = top + rowHeight / 2;
    drawIcon(ctx, `arrow-${item.direction ?? spec.direction}`, x + .10 * unit, rowY, .115 * unit);
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'left';
    text(ctx, item.label, x + .21 * unit, rowY - (item.note ? .04 * unit : 0), .125 * unit, width - .275 * unit);
    if (item.note) text(ctx, item.note, x + .21 * unit, rowY + .075 * unit, .07 * unit, width - .275 * unit, 500);
    top += rowHeight;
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
  const { theme, title, direction, items, labels, note, size } = spec;
  const key = `${kind}:${JSON.stringify({ theme, title, direction, items, labels, note, size: kind === 'overview' ? size : null })}`;
  let material = materials.get(key);
  if (!material) {
    const map = kind === 'overview'
      ? canvasTex(Math.round(size[0] * 512), Math.round(size[1] * 512), (ctx, w, h) => overviewTexture(ctx, w, h, spec), { aniso: 16 })
      : canvasTex(512, 1024, (ctx, w, h) => arrowTexture(ctx, w, h, spec), { aniso: 16 });
    map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
    material = new THREE.MeshBasicMaterial({ map, alphaTest: .45, depthWrite: false, toneMapped: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -12 });
    materials.set(key, material);
  }
  return material;
}

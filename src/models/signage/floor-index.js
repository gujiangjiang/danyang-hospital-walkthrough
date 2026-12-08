import { floorLabel } from '../../data/floor-levels.js';
import { WAYFINDING as C, printedBoard, wayfindingPrint } from './wayfinding-board.js';

export function floorIndex({ floor, rows, at, location, width = .68, height = 2.10 }) {
  const w = 720, h = Math.round(w * height / width), current = floorLabel(floor.id);
  const unit = w / width;
  const key = JSON.stringify(['floor-index', floor.id, width, height, rows]);
  const material = wayfindingPrint(key, w, h, ctx => {
    ctx.fillStyle = C.paper; ctx.fillRect(0, 0, w, h);
    const header = unit * .28, footer = unit * .075;
    ctx.fillStyle = C.green; ctx.fillRect(0, 0, w, header);
    ctx.fillStyle = C.accent; ctx.fillRect(0, header - 7, w, 7);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = C.paper; ctx.font = `700 ${unit * .085}px ${C.font}`;
    ctx.fillText(current, 32, header * .32);
    ctx.font = `650 ${unit * .037}px ${C.font}`; ctx.fillText('楼层索引', 34, header * .71);
    ctx.textAlign = 'right'; ctx.fillStyle = C.mint; ctx.font = `500 ${unit * .016}px ${C.font}`;
    ctx.fillText('丹阳市人民医院', w - 30, header * .80);
    const top = header + unit * .025, bottom = h - footer - unit * .018;
    const rowHeight = (bottom - top) / rows.length, labelX = w * .17, textX = w * .32;
    for (const [i, row] of rows.entries()) {
      const y = top + i * rowHeight, active = floor.id >= row.floors[0] && floor.id <= row.floors[1];
      // Short routes keep each title/detail together within the taller band.
      const textHeight = Math.min(rowHeight, unit * .12), textY = y + (rowHeight - textHeight) / 2;
      ctx.fillStyle = active ? C.green : i % 2 ? '#e8eee5' : C.paper;
      ctx.fillRect(24, y, w - 48, rowHeight - 2);
      if (active) { ctx.fillStyle = C.accent; ctx.fillRect(24, y, 7, rowHeight - 2); }
      ctx.textAlign = 'center'; ctx.fillStyle = active ? C.paper : C.teal;
      ctx.font = `700 ${unit * .041}px ${C.font}`;
      ctx.fillText(row.label, labelX, textY + textHeight * .40, w * .22);
      if (active) {
        ctx.font = `550 ${unit * .016}px ${C.font}`; ctx.fillStyle = C.mint;
        ctx.fillText('当前楼层', labelX, textY + textHeight * .77);
      }
      ctx.textAlign = 'left'; ctx.fillStyle = active ? C.paper : C.ink;
      ctx.font = `650 ${unit * .030}px ${C.font}`; ctx.fillText(row.title, textX, textY + textHeight * .34, w - textX - 35);
      ctx.fillStyle = active ? C.mint : C.muted;
      ctx.font = `500 ${unit * .020}px ${C.font}`; ctx.fillText(row.detail, textX, textY + textHeight * .73, w - textX - 35);
    }
    ctx.fillStyle = C.mint; ctx.fillRect(0, h - footer, w, footer);
    ctx.fillStyle = C.green; ctx.textAlign = 'center'; ctx.font = `500 ${unit * .017}px ${C.font}`;
    ctx.fillText('丹阳市人民医院 · 楼层导览', w / 2, h - footer / 2);
  });
  const board = printedBoard(width, height, material);
  board.name = `${current} · ${location} · 楼层索引`;
  board.userData.floorIndex = { floor: floor.id, at, location, width, height, current,
    rows: rows.map(row => ({ ...row, active: floor.id >= row.floors[0] && floor.id <= row.floors[1] })) };
  return board;
}

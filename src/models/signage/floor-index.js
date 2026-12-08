import { floorLabel } from '../../data/floor-levels.js';
import { WAYFINDING as C, printedBoard, wayfindingPrint } from './wayfinding-board.js';

const ROW_HEIGHT = .085, HEADER_HEIGHT = .24, FOOTER_HEIGHT = .07;
const TOP_GAP = .025, BOTTOM_GAP = .012, FRAME = .008;

export function floorIndex({ floor, rows, at, location, width = .68 }) {
  const height = FRAME + HEADER_HEIGHT + TOP_GAP + rows.length * ROW_HEIGHT + BOTTOM_GAP + FOOTER_HEIGHT;
  // printedBoard leaves a 4 mm frame on each edge. Use the actual face so
  // every printed row stays 85 mm tall for both board widths and all row counts.
  const faceWidth = width - FRAME, faceHeight = height - FRAME;
  const w = 720, h = Math.round(w * faceHeight / faceWidth), current = floorLabel(floor.id);
  const unit = w / faceWidth, printHeight = unit * faceHeight;
  const key = JSON.stringify(['floor-index', floor.id, width, height, rows]);
  const material = wayfindingPrint(key, w, h, ctx => {
    ctx.scale(1, h / printHeight);
    ctx.fillStyle = C.paper; ctx.fillRect(0, 0, w, printHeight);
    const header = unit * HEADER_HEIGHT, footer = unit * FOOTER_HEIGHT;
    ctx.fillStyle = C.green; ctx.fillRect(0, 0, w, header);
    ctx.fillStyle = C.accent; ctx.fillRect(0, header - 7, w, 7);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = C.paper; ctx.font = `700 ${unit * .085}px ${C.font}`;
    ctx.fillText(current, 32, header * .32);
    ctx.font = `650 ${unit * .037}px ${C.font}`; ctx.fillText('楼层索引', 34, header * .71);
    ctx.textAlign = 'right'; ctx.fillStyle = C.mint; ctx.font = `500 ${unit * .016}px ${C.font}`;
    ctx.fillText('丹阳市人民医院', w - 30, header * .80);
    const top = header + unit * TOP_GAP;
    const rowHeight = unit * ROW_HEIGHT, labelX = w * .17, textX = w * .32;
    for (const [i, row] of rows.entries()) {
      const y = top + i * rowHeight, active = floor.id >= row.floors[0] && floor.id <= row.floors[1];
      ctx.fillStyle = active ? C.green : i % 2 ? '#e8eee5' : C.paper;
      ctx.fillRect(24, y, w - 48, rowHeight - 2);
      if (active) { ctx.fillStyle = C.accent; ctx.fillRect(24, y, 7, rowHeight - 2); }
      ctx.textAlign = 'center'; ctx.fillStyle = active ? C.paper : C.teal;
      ctx.font = `700 ${unit * .041}px ${C.font}`;
      ctx.fillText(row.label, labelX, y + rowHeight * .40, w * .22);
      if (active) {
        ctx.font = `550 ${unit * .016}px ${C.font}`; ctx.fillStyle = C.mint;
        ctx.fillText('当前楼层', labelX, y + rowHeight * .77);
      }
      ctx.textAlign = 'left'; ctx.fillStyle = active ? C.paper : C.ink;
      ctx.font = `650 ${unit * .030}px ${C.font}`; ctx.fillText(row.title, textX, y + rowHeight * .34, w - textX - 35);
      ctx.fillStyle = active ? C.mint : C.muted;
      ctx.font = `500 ${unit * .020}px ${C.font}`; ctx.fillText(row.detail, textX, y + rowHeight * .73, w - textX - 35);
    }
    ctx.fillStyle = C.mint; ctx.fillRect(0, printHeight - footer, w, footer);
    ctx.fillStyle = C.green; ctx.textAlign = 'center'; ctx.font = `500 ${unit * .017}px ${C.font}`;
    ctx.fillText('丹阳市人民医院 · 楼层导览', w / 2, printHeight - footer / 2);
  });
  const board = printedBoard(width, height, material);
  board.name = `${current} · ${location} · 楼层索引`;
  board.userData.floorIndex = { floor: floor.id, at, location, width, height, current,
    rows: rows.map(row => ({ ...row, active: floor.id >= row.floors[0] && floor.id <= row.floors[1] })) };
  return board;
}

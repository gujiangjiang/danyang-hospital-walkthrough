import { floorLabel } from '../../data/floor-levels.js';
import { WAYFINDING as C, printedBoard, wayfindingPrint } from './wayfinding-board.js';

function drawPlan(ctx, floor, at, x, y, width, height) {
  const bounds = floor.slab.flat(2);
  const xs = bounds.map(p => p[0]), zs = bounds.map(p => p[1]);
  const minX = Math.min(...xs), minZ = Math.min(...zs), maxX = Math.max(...xs), maxZ = Math.max(...zs);
  const scale = Math.min((width - 30) / (maxX - minX), (height - 26) / (maxZ - minZ));
  const project = p => [x + width / 2 + (p[0] - (minX + maxX) / 2) * scale,
    y + height / 2 + (p[1] - (minZ + maxZ) / 2) * scale];
  const polygon = (poly, fill) => {
    ctx.beginPath();
    for (const ring of poly) {
      ring.forEach((p, i) => { const [a, b] = project(p); i ? ctx.lineTo(a, b) : ctx.moveTo(a, b); });
      ctx.closePath();
    }
    ctx.fillStyle = fill; ctx.fill('evenodd');
  };
  floor.slab.forEach(poly => polygon(poly, '#e5ece3'));
  [...floor.walls, ...floor.columns].forEach(poly => polygon(poly, '#456658'));
  for (const lift of floor.lifts) {
    const [a, b, c, d] = lift.bounds;
    polygon([[[a, b], [c, b], [c, d], [a, d]]], C.teal);
  }
  const [px, py] = project(at);
  ctx.beginPath(); ctx.arc(px, py, 10, 0, Math.PI * 2);
  ctx.fillStyle = '#b14a36'; ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = 'right'; ctx.fillStyle = C.muted; ctx.font = `600 20px ${C.font}`;
  ctx.fillText('北 ↑', x + width - 6, y + 18);
}

export function floorIndex({ floor, rows, at, location, width = .82, height = 1.64 }) {
  const w = 720, h = Math.round(w * height / width), current = floorLabel(floor.id);
  const key = JSON.stringify(['floor-index', floor.id, at, location, width, height, rows]);
  const material = wayfindingPrint(key, w, h, ctx => {
    ctx.fillStyle = C.paper; ctx.fillRect(0, 0, w, h);
    const header = h * .19, mapTop = header + 76, mapHeight = h * .21;
    ctx.fillStyle = C.green; ctx.fillRect(0, 0, w, header);
    ctx.fillStyle = C.accent; ctx.fillRect(0, header - 7, w, 7);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = C.paper; ctx.font = `700 130px ${C.font}`;
    ctx.fillText(current, 40, header * .37);
    ctx.font = `650 48px ${C.font}`; ctx.fillText('楼层索引', 42, header * .75);
    ctx.textAlign = 'right'; ctx.fillStyle = C.mint; ctx.font = `500 23px ${C.font}`;
    ctx.fillText('丹阳市人民医院', w - 38, header * .76);
    ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.font = `600 28px ${C.font}`;
    ctx.fillText(location, 38, header + 41, w - 76);
    drawPlan(ctx, floor, at, 26, mapTop, w - 52, mapHeight);
    ctx.fillStyle = '#b14a36'; ctx.beginPath(); ctx.arc(47, mapTop + mapHeight + 27, 7, 0, Math.PI * 2); ctx.fill();
    ctx.textAlign = 'left'; ctx.fillStyle = C.muted; ctx.font = `500 23px ${C.font}`;
    ctx.fillText('您在此处 · 本层平面', 66, mapTop + mapHeight + 27);
    const top = mapTop + mapHeight + 66, bottom = h - 83, rowHeight = (bottom - top) / rows.length;
    for (const [i, row] of rows.entries()) {
      const y = top + i * rowHeight, active = floor.id >= row.floors[0] && floor.id <= row.floors[1];
      ctx.fillStyle = active ? C.green : i % 2 ? '#e8eee5' : C.paper;
      ctx.fillRect(24, y, w - 48, rowHeight - 2);
      if (active) { ctx.fillStyle = C.accent; ctx.fillRect(24, y, 7, rowHeight - 2); }
      ctx.textAlign = 'center'; ctx.fillStyle = active ? C.paper : C.teal;
      ctx.font = `700 ${row.label.length > 3 ? 37 : 57}px ${C.font}`;
      ctx.fillText(row.label, 103, y + rowHeight * .40, 138);
      if (active) {
        ctx.font = `550 21px ${C.font}`; ctx.fillStyle = C.mint;
        ctx.fillText('当前楼层', 103, y + rowHeight * .75);
      }
      ctx.textAlign = 'left'; ctx.fillStyle = active ? C.paper : C.ink;
      ctx.font = `650 31px ${C.font}`; ctx.fillText(row.title, 192, y + rowHeight * .35, w - 228);
      ctx.fillStyle = active ? C.mint : C.muted;
      ctx.font = `500 25px ${C.font}`; ctx.fillText(row.detail, 192, y + rowHeight * .71, w - 228);
    }
    ctx.fillStyle = C.mint; ctx.fillRect(0, h - 65, w, 65);
    ctx.fillStyle = C.green; ctx.textAlign = 'center'; ctx.font = `500 23px ${C.font}`;
    ctx.fillText('丹阳市人民医院 · 楼层导览', w / 2, h - 32);
  });
  const board = printedBoard(width, height, material);
  board.name = `${current} · ${location} · 楼层索引`;
  board.userData.floorIndex = { floor: floor.id, at, location, width, height, current,
    rows: rows.map(row => ({ ...row, active: floor.id >= row.floors[0] && floor.id <= row.floors[1] })) };
  return board;
}

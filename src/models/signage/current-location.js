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
  ctx.beginPath(); ctx.arc(px, py, 12, 0, Math.PI * 2);
  ctx.fillStyle = '#b14a36'; ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
  ctx.textAlign = 'right'; ctx.fillStyle = C.muted; ctx.font = `600 24px ${C.font}`;
  ctx.fillText('北 ↑', x + width - 6, y + 18);
}

export function currentLocation({ floor, at, location, width = .90, height = .90 }) {
  const w = 1000, h = Math.round(w * height / width), current = floorLabel(floor.id), unit = w / width;
  const key = JSON.stringify(['current-location', floor.id, at, location, width, height]);
  const material = wayfindingPrint(key, w, h, ctx => {
    const header = unit * .19, footer = unit * .08;
    ctx.fillStyle = C.paper; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = C.green; ctx.fillRect(0, 0, w, header);
    ctx.fillStyle = C.accent; ctx.fillRect(0, header - 5, w, 5);
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillStyle = C.paper;
    ctx.font = `700 ${unit * .052}px ${C.font}`; ctx.fillText(`${current} · 当前位置`, 34, header * .42);
    ctx.font = `500 ${unit * .021}px ${C.font}`; ctx.fillStyle = C.mint;
    ctx.fillText('丹阳市人民医院', 36, header * .77);
    ctx.fillStyle = C.ink; ctx.font = `600 ${unit * .025}px ${C.font}`;
    ctx.fillText(location, 36, header + unit * .043, w - 72);
    const mapTop = header + unit * .085;
    drawPlan(ctx, floor, at, 30, mapTop, w - 60, h - footer - mapTop - 22);
    ctx.fillStyle = C.mint; ctx.fillRect(0, h - footer, w, footer);
    ctx.fillStyle = '#b14a36'; ctx.beginPath(); ctx.arc(48, h - footer / 2, 9, 0, Math.PI * 2); ctx.fill();
    ctx.textAlign = 'left'; ctx.fillStyle = C.green; ctx.font = `550 ${unit * .021}px ${C.font}`;
    ctx.fillText('您在此处 · 本层平面', 72, h - footer / 2);
  });
  const board = printedBoard(width, height, material);
  board.name = `${current} · ${location} · 当前位置牌`;
  board.userData.currentLocation = { floor: floor.id, at, location, width, height, current };
  return board;
}

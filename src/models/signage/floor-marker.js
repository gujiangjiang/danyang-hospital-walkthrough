import { floorLabel } from '../../data/floor-levels.js';
import { WAYFINDING as C, printedBoard, wayfindingPrint } from './wayfinding-board.js';

export const FLOOR_MARKER_DIAMETER = .52;

export function floorMarker(floor) {
  const label = floorLabel(floor);
  const material = wayfindingPrint(`floor-marker:${floor}`, 640, 640, (ctx, w, h) => {
    ctx.fillStyle = C.green; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = C.accent; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2 - 15, 0, Math.PI * 2); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = C.mint; ctx.font = `500 29px ${C.font}`;
    ctx.fillText('当 前 楼 层', w / 2, 106);
    ctx.fillStyle = C.paper; ctx.font = `650 ${floor > 9 ? 228 : 260}px ${C.font}`;
    ctx.fillText(label, w / 2, 300, w * .80);
    ctx.fillStyle = C.mint; ctx.fillRect(0, 440, w, 200);
    ctx.fillStyle = C.green; ctx.font = `650 34px ${C.font}`;
    ctx.fillText('丹阳市人民医院', w / 2, 493, w * .74);
  });
  const group = printedBoard(FLOOR_MARKER_DIAMETER, FLOOR_MARKER_DIAMETER, material, { round: true });
  group.name = `${label} · 楼梯门上楼层牌`;
  group.userData.floorMarker = { floor, label };
  return group;
}

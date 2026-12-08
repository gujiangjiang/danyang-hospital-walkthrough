import { floorLabel } from '../../data/floor-levels.js';
import { drawIcon } from '../../ui/icons.js';
import { WAYFINDING as C, printedBoard, wayfindingPrint } from './wayfinding-board.js';

export function stairDirection(lowerFloor, upperFloor) {
  const upper = floorLabel(upperFloor), lower = floorLabel(lowerFloor);
  const material = wayfindingPrint(`stair-direction:${lower}:${upper}`, 512, 768, (ctx, w, h) => {
    ctx.fillStyle = C.paper; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = C.green; ctx.fillRect(0, 0, w, 91);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = C.paper; ctx.font = `650 37px ${C.font}`;
    ctx.fillText('楼 层 指 引', w / 2, 47);
    for (const [label, y, direction, caption] of [[upper, 246, 'up', '上行'], [lower, 525, 'down', '下行']]) {
      drawIcon(ctx, `arrow-${direction}`, 86, y - 14, 76, C.teal);
      ctx.fillStyle = C.green; ctx.font = `700 ${label.length > 2 ? 115 : 145}px ${C.font}`;
      ctx.fillText(label, 306, y - 8, 300);
      ctx.fillStyle = C.muted; ctx.font = `500 28px ${C.font}`;
      ctx.fillText(caption, 306, y + 93);
    }
    ctx.fillStyle = C.line; ctx.fillRect(38, 390, w - 76, 2);
    ctx.fillStyle = C.mint; ctx.fillRect(0, 689, w, h - 689);
    ctx.fillStyle = C.green; ctx.font = `600 28px ${C.font}`;
    ctx.fillText('丹阳市人民医院', w / 2, 727);
  });
  const group = printedBoard(.56, .84, material);
  group.name = `${lower}–${upper} · 楼梯半平台指引`;
  group.userData.stairDirection = { lowerFloor, upperFloor };
  return group;
}

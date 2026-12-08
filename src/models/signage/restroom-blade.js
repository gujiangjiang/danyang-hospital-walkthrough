import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { drawIcon } from '../../ui/icons.js';
import { WAYFINDING as C, printedBoard, wayfindingPrint } from './wayfinding-board.js';

// Local +Z projects from the wall; the two printed faces look along the corridor.
export function restroomBlade({ accessible = false } = {}) {
  const width = .56, height = .60, gap = .055;
  const icons = accessible ? ['restroom-man', 'accessible', 'restroom-woman']
    : ['restroom-man', 'restroom-woman'];
  const material = wayfindingPrint(`restroom-blade:${accessible}`, 560, 600, (ctx, w, h) => {
    ctx.fillStyle = C.green; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = C.accent; ctx.lineWidth = 3; ctx.strokeRect(15, 15, w - 30, h - 30);
    icons.forEach((icon, i) => drawIcon(ctx, icon, w * (i + .5) / icons.length, 160,
      accessible ? 146 : 174, C.paper));
    ctx.fillStyle = C.accent; ctx.fillRect(38, 281, w - 76, 3);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = C.paper; ctx.font = `650 86px ${C.font}`;
    ctx.fillText('卫生间', w / 2, 357);
    ctx.fillStyle = C.mint; ctx.font = `500 32px ${C.font}`;
    ctx.fillText(accessible ? '男 · 无障碍 · 女' : '公共卫生间', w / 2, 437);
    ctx.fillStyle = C.mint; ctx.fillRect(0, 510, w, h - 510);
    ctx.fillStyle = C.green; ctx.font = `600 31px ${C.font}`;
    ctx.fillText('丹阳市人民医院', w / 2, 553);
  });
  const group = new THREE.Group();
  const board = printedBoard(width, height, material, { doubleSided: true });
  board.position.z = gap + width / 2; board.rotation.y = Math.PI / 2;
  group.add(board);
  block(group, MAT.steel, 0, 0, 0, .10, .46, .016);
  for (const y of [-.19, .19]) block(group, MAT.steel, 0, y, .030, .025, .025, .060);
  group.name = `${accessible ? '男 · 无障碍 · 女' : '公共卫生间'} · 双面侧挂牌`;
  group.userData.restroomBlade = { width, height, gap, projection: gap + width, icons, accessible };
  return group;
}

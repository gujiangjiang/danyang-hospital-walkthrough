import { doorLeafHeight } from '../../building/openings/door-specs.js';
import { span } from '../../scene/spatial/polygons.js';

// Additional rescue-hall headers requested in 1.46.19. The thresholds follow
// 建筑14 M1823 / FMZ1823 / M1523; these do not replace the extracted CAD exits.
const RESUSCITATION_EXITS = [
  { id: 'F1-RESUS-S', at: [22.4725, 35.399], approach: [0, -1], name: '抢救大厅南门' },
  { id: 'F1-RESUS-N', at: [22.0895, 9.9], approach: [0, 1], name: '抢救大厅北门 · CT／DR通道' },
  { id: 'F1-RESUS-W', at: [10.791, 15.439], approach: [1, 0], name: '抢救大厅西门' },
];

export function resuscitationExitHeaders(floor) {
  if (floor.id !== 1) return [];
  return RESUSCITATION_EXITS.map(exit => {
    const door = floor.doors.find(door => {
      const edge = span(door.a, door.b);
      return Math.hypot(edge.x - exit.at[0], edge.z - exit.at[1]) < .02;
    });
    if (!door) throw new Error('抢救大厅安全出口缺少原图门洞：' + exit.name);
    return { ...exit, a: door.a, b: door.b, depth: door.depth,
      height: doorLeafHeight(door, span(door.a, door.b).length) };
  });
}

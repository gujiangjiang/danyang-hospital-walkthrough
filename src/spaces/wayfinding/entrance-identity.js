import { inPolygon } from '../../scene/spatial/polygons.js';
import { stairDoors } from './stair-signs.js';
import { resuscitationEntrances } from './resuscitation-entrances.js';

const supportKinds = new Set(['plant', 'prep', 'scrub', 'sampling', 'service', 'reception',
  'store', 'office', 'duty', 'treatment', 'locker', 'control', 'wash']);

// Signage uses the destination across each actual door, independently of the
// nearest text anchor used by the historic door-leaf design. No CAD is changed.
export function entranceIdentity(floor, item, edge, nearest, outward) {
  if (item.wardAntePartition || item.wardBathroomAnte) return { room: nearest, outward };
  const rescue = resuscitationEntrances(floor, edge)[0];
  if (rescue) return { ...rescue, required: true };
  const stair = floor.stairs.find(stair => stairDoors(stair, floor).includes(item));
  if (stair) {
    const ring = stair.enclosures[Math.max(0, Math.min(floor.id - 1, 2))];
    const inside = (stair.start - .4 - edge.x) * -edge.dz
      + ((ring[0][1] + ring.at(-1)[1]) / 2 - edge.z) * edge.dx;
    if (floor.id === 1 && stair.id === 'LT2' && Math.abs(edge.z) < .02)
      return { room: { name: '室外出口', kind: 'circulation' }, outward: inside > 0 ? 1 : -1, required: true };
    return { room: { name: `楼梯间 ${stair.id}`, kind: 'circulation' }, outward: inside > 0 ? -1 : 1, required: true };
  }
  if (floor.id === 1 && Math.hypot(edge.x - 12.9415, edge.z - 29.669) < .02)
    return { room: { name: '天井', kind: 'circulation' }, outward: -1, required: true };
  // 建筑14 W2: these two doors approach the WC from the buffer and the rescue
  // hall. The room's inside has no plaque; both actual approaches need one.
  if (floor.id === 1 && nearest?.privateRestroom === 'emergency-resuscitation-wc')
    return { room: { ...nearest, name: '卫生间' }, outward, sanitaryEntrance: true, required: true };
  // 建筑15 FMZ1523: the west entry reaches the same laboratory lobby as
  // the signed east entry, but is over 8 m from its text anchors.
  if (floor.id === 2 && Math.hypot(edge.x - 24.9995, edge.z - 5.499) < .02)
    return { room: floor.districts.find(room => room.name === '急诊检验'), outward: 1,
      required: true, secondaryDepartment: true };
  // Reviewed main-plan thresholds whose cells carry no directory anchor.
  const entries = {
    1: [
      // 建筑14 FM1823-K: both doors border “扩大前室”, connecting the waiting
      // hall with 谈话间、天井、LT3及挂号收费处; JZ1/JZ2 are farther north.
      [7.3515, 31.801, '扩大前室', -1], [12.2995, 35.399, '扩大前室', -1],
      [28.6005, 8.699, '住院部通道', -1],
    ],
    2: [
      [11.5995, 5.616, '污物电梯厅', 1], [12.7465, 32.7, '楼梯前室 LT3', 1],
      [33.93, 9.925, '管道井', 1], [54.4995, 5.7, '缓冲', -1], [52.798, 4.191, '缓冲', -1],
      [31.2, 21.2515, '输液区', 1], [22.318, 27.1, '输液区', 1],
    ],
    3: [[12.838, 32.7, '楼梯前室 LT3', 1], [21.3, 15.509, '急诊病房走廊', 1]],
  };
  const entry = entries[floor.id].find(([x, z]) => Math.hypot(edge.x - x, edge.z - z) < .02);
  if (entry) return { room: { name: entry[2], kind: 'circulation' }, outward: entry[3], required: true };
  if (nearest?.ward || nearest?.wardBathroom || nearest?.privateRestroom || nearest?.kind === 'shaft')
    return { room: nearest, outward };
  if (item.room || ['clinic', 'dental', 'ecg', 'ultrasound', 'ct', 'dr', 'or', 'dsa', 'wc'].includes(nearest?.kind)
    || nearest?.kind === 'resus' && nearest.area < 100)
    return { room: nearest, outward };

  const rooms = [...floor.districts];
  // 建筑14 splits “设备 / 存放” over two text anchors. The equipment cell
  // itself has a door but no district in the visitor's room directory.
  if (floor.id === 1) for (const [name, [x, z]] of floor.labels.filter(([name]) => name === '设备')) {
    const poly = floor.rooms.find(poly => inPolygon(poly, x, z));
    if (poly) rooms.push({ name: '设备存放', kind: 'store', x, z, poly });
  }
  const candidates = [];
  for (const room of rooms) {
    if (!room.poly || !supportKinds.has(room.kind) || room.restroomAnte || room.wardBathroomAnte
      || room.kind === 'wash' && /卫生|淋浴|盥洗/.test(room.name)) continue;
    for (const side of [-1, 1]) {
      if (![.18, .32, .55].some(gap => inPolygon(room.poly,
        edge.x - edge.dz * side * ((item.depth || .18) / 2 + gap),
        edge.z + edge.dx * side * ((item.depth || .18) / 2 + gap)))) continue;
      const ring = room.poly[0];
      const area = Math.abs(ring.reduce((sum, a, i) => {
        const b = ring[(i + 1) % ring.length]; return sum + a[0] * b[1] - a[1] * b[0];
      }, 0)) / 2;
      // Open nursing/infusion/rescue zones can carry several labels in the
      // same large polygon. They do not define a small room across this door.
      if (area > 100) continue;
      candidates.push({ room, outward: -side, score: area + Math.hypot(room.x - edge.x, room.z - edge.z) * .001 });
    }
  }
  const best = candidates.sort((a, b) => a.score - b.score)[0];
  if (!best) return { room: nearest, outward };
  const sameCell = candidates.filter(p => p.room.poly === best.room.poly && p.outward === best.outward);
  const names = [...new Set(sameCell.map(p => p.room.name))];
  const title = names.includes('新风机房') && names.includes('排烟机房') ? '新风机房/排烟机房'
    : names.includes('污洗') && names.includes('晾晒') ? '污洗/晾晒' : best.room.name;
  return { room: title === '挂号收费' ? { ...best.room, name: '挂号收费处' }
    : title === best.room.name ? best.room : { ...best.room, name: title }, outward: best.outward, required: true };
}

import stairs from '../../data/config/stairs.json';
import ward from '../../data/generated/ward-structure.json';
import { LIFT_STOPS } from '../../data/elevator-stops.js';
import { RENOVATION_NOTICE } from '../../data/transport-access.js';

// 上部楼层按用户指定的病区名称逐层展示；空间仍为未开放框架。
const wardNames = ['四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四', '十五', '十六'];
export const FLOOR_INDEX_ROWS = [
  ...wardNames.map((name, i) => ({ floors: [i + 4, i + 4], label: `${i + 4}F`,
    title: `${name}病区`, detail: RENOVATION_NOTICE })).reverse(),
  { floors: [3, 3], label: '3F', title: '急诊病房 · 留观', detail: 'EICU 重症监护' },
  { floors: [2, 2], label: '2F', title: '急诊输液 · 检验', detail: '急诊手术 · DSA' },
  { floors: [1, 1], label: '1F', title: '急诊急救 · 影像', detail: '诊室 · 药房 · 住院入口' },
  { floors: [0, 0], label: 'B1', title: '地下层', detail: RENOVATION_NOTICE },
];

export function floorIndexRows(serves) {
  const destinations = new Map();
  for (const id of serves) {
    if (LIFT_STOPS[id]) {
      for (const floor of LIFT_STOPS[id]) destinations.set(floor, 'floor');
      continue;
    }
    const stair = stairs.find(stair => stair.id === id);
    if (!stair) throw new Error(`楼层索引未找到交通设施：${id}`);
    const tower = ward.towerStairs.includes(id), top = tower ? 16 : 4;
    for (let floor = stair.firstFloor ?? 0; floor <= top; floor++) {
      // 共用牌取停靠并集；同标高同时有病区和天台时，保留病区入口。
      const destination = !tower && floor === top ? 'roof' : 'floor';
      if (!destinations.has(floor) || destination === 'floor') destinations.set(floor, destination);
    }
  }
  return FLOOR_INDEX_ROWS.filter(row => destinations.has(row.floors[0])).map(row =>
    destinations.get(row.floors[0]) === 'roof' ? { ...row, title: '四层天台' } : row);
}

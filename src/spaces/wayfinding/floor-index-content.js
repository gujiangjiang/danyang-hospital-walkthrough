// 上部楼层按用户指定的病区名称逐层展示；空间仍为未开放框架。
const wardNames = ['四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四', '十五', '十六'];
export const FLOOR_INDEX_ROWS = [
  ...wardNames.map((name, i) => ({ floors: [i + 4, i + 4], label: `${i + 4}F`,
    title: `${name}病区`, detail: '暂未开放' })).reverse(),
  { floors: [3, 3], label: '3F', title: '急诊病房 · 留观', detail: 'EICU 重症监护' },
  { floors: [2, 2], label: '2F', title: '急诊输液 · 检验', detail: '急诊手术 · DSA' },
  { floors: [1, 1], label: '1F', title: '急诊急救 · 影像', detail: '诊室 · 药房 · 住院入口' },
  { floors: [0, 0], label: 'B1', title: '地下层框架', detail: '指定电梯可达' },
];

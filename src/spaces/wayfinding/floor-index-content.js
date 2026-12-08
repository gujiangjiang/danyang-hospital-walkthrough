// 仅列出已有图纸确认的用途；上部框架不编造科室名称。
export const FLOOR_INDEX_ROWS = [
  { floors: [4, 16], label: '4–16F', title: '住院楼框架', detail: '暂未开放' },
  { floors: [3, 3], label: '3F', title: '急诊病房 · 留观', detail: 'EICU 重症监护' },
  { floors: [2, 2], label: '2F', title: '急诊输液 · 检验', detail: '急诊手术 · DSA' },
  { floors: [1, 1], label: '1F', title: '急诊急救 · 影像', detail: '诊室 · 药房 · 住院入口' },
  { floors: [0, 0], label: 'B1', title: '地下层框架', detail: '指定电梯可达' },
];

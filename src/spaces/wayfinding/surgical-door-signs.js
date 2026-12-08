// 建筑15：急诊手术室三门、DSA手术室两门与东侧通道门
// 采用同一蓝色横牌。按门洞定位，避免按最近房间漏掉刷手通道。
const surgicalDoorSigns = [
  { at: [2.4425, 24.691], normal: [0, -1], title: '急诊手术室' },
  { at: [1.1475, 31.001], normal: [0, 1], title: '急诊手术室' },
  { at: [-.030, 26.3315], normal: [-1, 0], title: '急诊手术室' },
  { at: [21.300, 34.0045], normal: [1, 0], title: 'DSA通道' },
  { at: [15.949, 35.399], normal: [0, -1], title: 'DSA手术室' },
  { at: [21.300, 36.6435], normal: [1, 0], title: 'DSA手术室' },
];

export function surgicalDoorSign(floor, edge) {
  return floor.id === 2 ? surgicalDoorSigns.find(spec => Math.hypot(edge.x - spec.at[0], edge.z - spec.at[1]) < .02) : null;
}

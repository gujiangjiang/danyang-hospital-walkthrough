const E = Math.PI / 2, W = -Math.PI / 2, N = Math.PI;

// 建筑16 is the common arrangement. Overrides keep 建筑14's different DT5
// approach and the measured 1/2F wall faces; no floor owns a duplicate list.
const COMMON = [
  { id: 'emergency-lifts', at: [9.845, 10.89], yaw: W, location: '急诊电梯厅', serves: ['JZ1', 'JZ2'] },
  { id: 'patient-lifts', at: [43.096, 12.185], yaw: W, width: .54, location: '病员电梯厅', serves: ['DT1', 'DT2', 'DT3', 'DT4'] },
  { id: 'service-lift', at: [9.531, 3.799], yaw: E, width: .68, location: '污物电梯厅', serves: ['DT5'] },
  { id: 'service-stair', at: [10.3162, 1.865], yaw: E, location: 'LT2 楼梯间', serves: ['LT2'], map: { at: [10.3162, .975] } },
  { id: 'stair-west', at: [11.815, 31.7245], yaw: E, location: 'LT3 楼梯出口', serves: ['LT3'], map: { at: [11.815, 30.8345] } },
  { id: 'stair-east', at: [45.745, 11.20], yaw: E, location: 'LT1 楼梯出口', serves: ['LT1'], map: { at: [45.745, 10.31] } },
];

const OVERRIDES = {
  1: {
    'service-lift': { at: [10.941, 5.425], yaw: N },
    'stair-west': { at: [11.815, 31.70], map: { at: [11.815, 30.81] } },
  },
  2: { 'emergency-lifts': { at: [9.797, 10.89] } },
};

const layouts = id => COMMON.map(spec => ({ ...spec, ...OVERRIDES[id]?.[spec.id] }));
export const FLOOR_INDEX_LAYOUTS = Object.fromEntries([1, 2, 3].map(id => [id, layouts(id)]));

export function floorIndexLayouts(floor) {
  const present = new Set([...floor.lifts, ...floor.stairs].map(item => item.id));
  return layouts(floor.id).map(spec => ({ ...spec, serves: spec.serves.filter(id => present.has(id)) }))
    .filter(spec => spec.serves.length);
}

const E = Math.PI / 2, W = -Math.PI / 2, N = Math.PI;

// CAD wall faces, in metres. DT5 retains its north-facing board on the short
// wall beside the lift. LT2's index/map pair is centred on the west landing wall
// (建筑14–16 WALL1579/1642/32391, WALL2556/2595, WALL2551/2590).
// LT3 stays opposite the stair exit; an open passage leaf may temporarily cover it.
// DT1/2 and DT3/4 face opposite sides of the patient lift hall: each bank needs
// its own board on the solid pier between its doors. LT1 uses the solid
// western FMZ1423 exit wall, with the round floor marker over the actual door.
export const FLOOR_INDEX_LAYOUTS = {
  1: [
    { id: 'emergency-lifts', at: [9.845, 10.89], yaw: W, location: '急诊电梯厅', serves: ['JZ1', 'JZ2'] },
    { id: 'patient-lifts', at: [43.096, 12.185], yaw: W, width: .54, location: '病员电梯厅 · 东侧', serves: ['DT3', 'DT4'] },
    { id: 'patient-lifts-west', at: [38.493, 11.80], yaw: E, width: .54, location: '病员电梯厅 · 西侧', serves: ['DT1', 'DT2'] },
    { id: 'service-lift', at: [12.86, 5.415], yaw: N, width: .68, location: '污物电梯厅', serves: ['DT5'] },
    { id: 'service-stair', at: [10.3162, 1.865], yaw: E, location: 'LT2 楼梯间', serves: ['LT2'], map: { at: [10.3162, .975] } },
    { id: 'stair-west', at: [11.815, 31.70], yaw: E, location: 'LT3 楼梯出口', serves: ['LT3'], map: { at: [11.815, 30.81] } },
    { id: 'stair-east', at: [45.745, 11.20], yaw: E, location: 'LT1 楼梯出口', serves: ['LT1'], map: { at: [45.745, 10.31] } },
  ],
  2: [
    { id: 'emergency-lifts', at: [9.797, 10.89], yaw: W, location: '急诊电梯厅', serves: ['JZ1', 'JZ2'] },
    { id: 'patient-lifts', at: [43.096, 12.185], yaw: W, width: .54, location: '病员电梯厅 · 东侧', serves: ['DT3', 'DT4'] },
    { id: 'patient-lifts-west', at: [38.493, 11.80], yaw: E, width: .54, location: '病员电梯厅 · 西侧', serves: ['DT1', 'DT2'] },
    { id: 'service-lift', at: [12.86, 5.415], yaw: N, width: .68, location: '污物电梯厅', serves: ['DT5'] },
    { id: 'service-stair', at: [10.3162, 1.865], yaw: E, location: 'LT2 楼梯间', serves: ['LT2'], map: { at: [10.3162, .975] } },
    { id: 'stair-west', at: [11.815, 31.7245], yaw: E, location: 'LT3 楼梯出口', serves: ['LT3'], map: { at: [11.815, 30.8345] } },
    { id: 'stair-east', at: [45.745, 11.20], yaw: E, location: 'LT1 楼梯出口', serves: ['LT1'], map: { at: [45.745, 10.31] } },
  ],
  3: [
    { id: 'emergency-lifts', at: [9.845, 10.89], yaw: W, location: '急诊电梯厅', serves: ['JZ1', 'JZ2'] },
    { id: 'patient-lifts', at: [43.096, 12.185], yaw: W, width: .54, location: '病员电梯厅 · 东侧', serves: ['DT3', 'DT4'] },
    { id: 'patient-lifts-west', at: [38.493, 11.80], yaw: E, width: .54, location: '病员电梯厅 · 西侧', serves: ['DT1', 'DT2'] },
    { id: 'service-lift', at: [12.86, 5.415], yaw: N, width: .68, location: '污物电梯厅', serves: ['DT5'] },
    { id: 'service-stair', at: [10.3162, 1.865], yaw: E, location: 'LT2 楼梯间', serves: ['LT2'], map: { at: [10.3162, .975] } },
    { id: 'stair-west', at: [11.815, 31.7245], yaw: E, location: 'LT3 楼梯出口', serves: ['LT3'], map: { at: [11.815, 30.8345] } },
    { id: 'stair-east', at: [45.745, 11.20], yaw: E, location: 'LT1 楼梯出口', serves: ['LT1'], map: { at: [45.745, 10.31] } },
  ],
};

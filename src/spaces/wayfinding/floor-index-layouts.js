const E = Math.PI / 2, W = -Math.PI / 2, N = Math.PI;

// CAD wall faces, in metres. DT5 and LT2 share the same north-facing board
// on the short wall to the right of the lift; the 2/3F passage stays clear.
// LT3 stays opposite the stair exit; an open passage leaf may temporarily cover it.
export const FLOOR_INDEX_LAYOUTS = {
  1: [
    { id: 'emergency-lifts', at: [9.845, 10.89], yaw: W, location: '急诊电梯厅' },
    { id: 'patient-lifts', at: [43.096, 12.185], yaw: W, width: .54, location: '病员电梯厅' },
    { id: 'service-stair', at: [12.86, 5.415], yaw: N, width: .68, location: 'LT2 楼梯出口 · 污物电梯', serves: ['LT2', 'DT5'] },
    { id: 'stair-west', at: [11.815, 31.70], yaw: E, location: 'LT3 楼梯出口', serves: ['LT3'] },
    { id: 'stair-east', at: [48.264, 5.815], yaw: 0, location: 'LT1 楼梯出口', serves: ['LT1'] },
  ],
  2: [
    { id: 'emergency-lifts', at: [9.797, 10.89], yaw: W, location: '急诊电梯厅' },
    { id: 'patient-lifts', at: [43.096, 12.185], yaw: W, width: .54, location: '病员电梯厅' },
    { id: 'service-stair', at: [12.86, 5.415], yaw: N, width: .68, location: 'LT2 楼梯出口 · 污物电梯', serves: ['LT2', 'DT5'] },
    { id: 'stair-west', at: [11.815, 31.7245], yaw: E, location: 'LT3 楼梯出口', serves: ['LT3'] },
    { id: 'stair-east', at: [49.20, 5.815], yaw: 0, location: 'LT1 平台外侧', serves: ['LT1'] },
  ],
  3: [
    { id: 'emergency-lifts', at: [9.845, 10.89], yaw: W, location: '急诊电梯厅' },
    { id: 'patient-lifts', at: [43.096, 12.185], yaw: W, width: .54, location: '病员电梯厅' },
    { id: 'service-stair', at: [12.86, 5.415], yaw: N, width: .68, location: 'LT2 楼梯出口 · 污物电梯', serves: ['LT2', 'DT5'] },
    { id: 'stair-west', at: [11.815, 31.7245], yaw: E, location: 'LT3 楼梯出口', serves: ['LT3'] },
    { id: 'stair-east', at: [49.30, 5.815], yaw: 0, y: 1.86, height: 1.40,
      location: 'LT1 平台外侧', serves: ['LT1'] },
  ],
};

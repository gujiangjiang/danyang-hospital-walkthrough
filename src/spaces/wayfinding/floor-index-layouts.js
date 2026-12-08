const E = Math.PI / 2, W = -Math.PI / 2, N = Math.PI;

// CAD wall faces, in metres. DT5 retains its north-facing board on the short
// wall beside the lift. LT2 has its own board centred on the west landing wall
// (建筑14–16 WALL1579/1642/32391, WALL2556/2595, WALL2551/2590).
// LT3 stays opposite the stair exit; an open passage leaf may temporarily cover it.
export const FLOOR_INDEX_LAYOUTS = {
  1: [
    { id: 'emergency-lifts', at: [9.845, 10.89], yaw: W, location: '急诊电梯厅' },
    { id: 'patient-lifts', at: [43.096, 12.185], yaw: W, width: .54, location: '病员电梯厅' },
    { id: 'service-lift', at: [12.86, 5.415], yaw: N, width: .68, location: '污物电梯厅', serves: ['DT5'] },
    { id: 'service-stair', at: [10.3162, 1.365], yaw: E, location: 'LT2 楼梯间', serves: ['LT2'] },
    { id: 'stair-west', at: [11.815, 31.70], yaw: E, location: 'LT3 楼梯出口', serves: ['LT3'] },
    { id: 'stair-east', at: [48.264, 5.815], yaw: 0, location: 'LT1 楼梯出口', serves: ['LT1'] },
  ],
  2: [
    { id: 'emergency-lifts', at: [9.797, 10.89], yaw: W, location: '急诊电梯厅' },
    { id: 'patient-lifts', at: [43.096, 12.185], yaw: W, width: .54, location: '病员电梯厅' },
    { id: 'service-lift', at: [12.86, 5.415], yaw: N, width: .68, location: '污物电梯厅', serves: ['DT5'] },
    { id: 'service-stair', at: [10.3162, 1.365], yaw: E, location: 'LT2 楼梯间', serves: ['LT2'] },
    { id: 'stair-west', at: [11.815, 31.7245], yaw: E, location: 'LT3 楼梯出口', serves: ['LT3'] },
    { id: 'stair-east', at: [49.20, 5.815], yaw: 0, location: 'LT1 平台外侧', serves: ['LT1'] },
  ],
  3: [
    { id: 'emergency-lifts', at: [9.845, 10.89], yaw: W, location: '急诊电梯厅' },
    { id: 'patient-lifts', at: [43.096, 12.185], yaw: W, width: .54, location: '病员电梯厅' },
    { id: 'service-lift', at: [12.86, 5.415], yaw: N, width: .68, location: '污物电梯厅', serves: ['DT5'] },
    { id: 'service-stair', at: [10.3162, 1.365], yaw: E, location: 'LT2 楼梯间', serves: ['LT2'] },
    { id: 'stair-west', at: [11.815, 31.7245], yaw: E, location: 'LT3 楼梯出口', serves: ['LT3'] },
    { id: 'stair-east', at: [49.30, 5.815], yaw: 0, y: 1.86, height: 1.40,
      location: 'LT1 平台外侧', serves: ['LT1'] },
  ],
};

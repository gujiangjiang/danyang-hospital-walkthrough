const WEST = Math.PI / 2;
const EAST = -WEST;

export const NURSE_STATIONS = {
  resuscitation: {
    unit: '抢救大厅', summary: ['抢救床位', '转运协作', '物资联络'],
    face: [24.547, 22.16, -Math.PI / 2], wall: [27.510, 19.46, 2.10],
    // 建筑14：工作台长边及两端回折，保持原内侧工位。
    counter: {
      front: [24.56, 19.62, EAST], runs: [[.75, 1.68], [4.26, .80], [.30, 1.17]],
      highEnd: 2.10, drawers: [2.56],
      seats: [[25.07, 21.07, WEST], [25.07, 23.22, WEST]],
      printer: [25.82, 20.095], phone: [24.95, 20.055],
    },
  },
  infusion: {
    unit: '输液区', summary: ['成人输液', '儿童输液', '隔离用房'],
    // Fit the backing between the treatment door and the store's glass return.
    face: [20.811, 19.69, Math.PI / 2], wall: [18.642, 20.68, 1.20],
  },
  ward: {
    unit: '急诊病房', summary: ['病房床位', '护理交接', '探视信息'],
    face: [30.404, 11.42, Math.PI / 2], wall: [27.690, 11.00, 2.12],
    // 建筑16：病房护士站朝东，北端向内回折。
    counter: {
      front: [30.391, 14.491, WEST], runs: [[5.732, .80], [.75, 2.701]],
      // Low end joins the wall at x=27.690.
      wallEnd: { side: 1, depth: 2.701 },
      highEnd: 2.68, drawers: [1.78, 3.92],
      // Stagger the two seats at the return so their bases clear each other.
      seats: [[28.76, 8.44, 0], [29.85, 9.73, EAST], [29.85, 11.65, EAST], [29.85, 13.74, EAST]],
      printer: [30.04, 8.38], phone: [29.99, 10.50, EAST],
    },
  },
  eicu: {
    unit: 'EICU', summary: ['监护床位', '护理交接', '床旁设备'],
    face: [3.478, 24.86, -Math.PI / 2], wall: [5.910, 25.05, 2.14],
    // 建筑16 13100–13107、13328–13335：北端台面止于 x=4.889，
    // 与 x=5.690 的柱边之间留 800 mm 出入口。南端在 z=27.212 的玻璃窗台前收口。
    counter: {
      front: [3.493, 22.522, EAST], runs: [[.748, 1.396], [3.938, .766]],
      highEnd: 1.96, drawers: [2.72],
      seats: [[3.98, 24.06, WEST], [3.98, 26.20, WEST]],
      printer: [4.53, 23.005], phone: [4.02, 22.935],
    },
  },
};

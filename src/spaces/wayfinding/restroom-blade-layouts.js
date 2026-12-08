const E = Math.PI / 2, W = -Math.PI / 2;

// 建筑14–16公共卫生间入口外的实墙；成组卫生间以无障碍入口附近为安装点。
// 仅关联public-layouts中的公共用房，病房、值班及诊疗室内部卫生间不接入。
export const RESTROOM_BLADE_LAYOUTS = {
  1: [
    { id: 'north-restrooms', at: [42.85, 5.798], yaw: 0, rooms: ['1-men', '1-accessible', '1-women'] },
    { id: 'resuscitation-restroom', at: [20.858, 13.75], yaw: E, rooms: ['1-common'] },
  ],
  2: [
    { id: 'west-restrooms', at: [6.098, 11.49], yaw: E, rooms: ['2-men', '2-accessible', '2-women'] },
  ],
  3: [
    { id: 'west-restrooms', at: [6.098, 11.49], yaw: E, rooms: ['3-men', '3-accessible', '3-women'] },
    { id: 'east-restroom', at: [55.20, 3.398], yaw: 0, rooms: ['3-east'] },
    { id: 'eicu-restroom', at: [11.902, 37.12], yaw: W, rooms: ['3-eicu'] },
  ],
};

// Door centres identify the reviewed exceptions without changing the CAD door,
// its destination or the furnishings that make a wall plaque impractical.
export const ROOM_PLAQUE_EXCEPTIONS = {
  1: [
    { at: [7.5375, 0], guide: 'campus-northwest', reason: '北侧为室外院区连接出口，原有绿色院区导向识别；这里不是污物电梯厅入口，不新增错误的房间牌。' },
    { at: [28.503, 17.299], header: true, reason: '库房门侧转角位于抢救区护士站工作台内侧，门牌来向被工作台占用。' },
    { at: [1.405, 21.7845], reason: '胸痛卒中科值班室入口紧邻外窗和转角，诊室内侧没有足够的连续安装墙面。' },
    { at: [1.405, 13.7925], reason: '心电科值班室入口邻接外窗和短墙垛，最小牌体与门框无法同时留足边距。' },
    { at: [1.0855, 3.302], reason: '急诊摆药后勤门邻接玻璃窗及外墙转角，可用门垛不足。' },
    { at: [19.649, 13.1635], header: true, reason: '抢救区卫生间东门面向设备间旁窄通道，牌体贴本门门楣，从通道近处识别；不移到设备间外墙。' },
  ],
  2: [
    { at: [4.9405, 35.399], header: true, reason: '恢复区公共入口左侧门牌被谈话间转角遮挡，从本门门前不可见；改为本门门楣窄横牌。' },
    { at: [14.290, 34.0045], guide: 'dsa', reason: 'DSA过道入口已有介入检查公共方向牌，不重复设置「刷手」房间名称牌。' },
    { at: [4.801, 23.749], guide: 'surgery', reason: '急诊手术室过道入口已有手术区公共方向牌，不重复设置「刷手准备」房间名称牌。' },
    { at: [18.489, 19.4735], reason: '输液治疗室入口两侧为护士站护理大屏及玻璃隔断，墙牌会与现有设施重叠。' },
    { at: [18.5, 22.2145], reason: '大型输液库入口邻接护士站大屏、固定玻璃及门框，缺少可独立安装的实墙段。' },
    { at: [0.08, 19.9495], reason: '儿科值班室门位于外墙窗带与房间转角处，门侧没有合适的完整实墙。' },
  ],
  3: [
    { at: [15.1005, 39.601], reason: 'EICU办公室门旁为连续玻璃及短门垛，无法承托最小尺寸墙牌。' },
  ],
};

// LT1's west opening has a deep original reveal. Put the name on the actual
// approach-side finish, clear of both the reveal and the stair floor disc.
export function roomHeaderLayout(floor, edge) {
  const reviewed = roomPlaqueException(floor, edge);
  if (reviewed?.height) return { height: reviewed.height, normalOffset: reviewed.normalOffset };
  if (Math.abs(edge.x - 45.599) < .02 && Math.abs(edge.z - 8.97) < .04)
    return { height: 2.70 };
  return null;
}

export function roomPlaqueException(floor, edge) {
  return ROOM_PLAQUE_EXCEPTIONS[floor.id]?.find(({ at: [x, z] }) => Math.hypot(edge.x - x, edge.z - z) < .015);
}

// The lab's green gateway spans its doorway. Move the triangular sign and its
// screen together along the east wall, beyond the gateway's lower corner.
export function departmentMountLayout(floor, edge) {
  if (floor.id === 2 && Math.hypot(edge.x - 46.9985, edge.z - 5.499) < .02)
    return { jambGaps: [1.36, 1.68, 1.04], maxJambGap: 1.50 };
  return null;
}

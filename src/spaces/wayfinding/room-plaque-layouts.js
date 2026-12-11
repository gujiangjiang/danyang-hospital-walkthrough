// Door centres identify the reviewed exceptions without changing the CAD door,
// its destination or the furnishings that make a wall plaque impractical.
export const ROOM_PLAQUE_EXCEPTIONS = {
  1: [
    { at: [7.5375, 0], guide: 'campus-northwest', reason: '北侧为室外院区连接出口，原有绿色院区导向识别；这里不是污物电梯厅入口，不新增错误的房间牌。' },
    { at: [4.2585, 32.7], wallMounts: [
      { outward: -1, x: 3.28, z: 32.79, yaw: 0 },
      { outward: 1, x: 5.238, z: 32.61, yaw: Math.PI },
    ], reason: '清创室与急诊创伤科连通门两面均有完整实墙，使用30×48厘米普通门牌，分别标识跨门后的目的房间。' },
    { at: [1.405, 21.7845], reason: '胸痛卒中科值班室入口紧邻外窗和转角，诊室内侧没有足够的连续安装墙面。' },
    { at: [1.405, 13.7925], reason: '心电科值班室入口邻接外窗和短墙垛，最小牌体与门框无法同时留足边距。' },
    { at: [1.0855, 3.302], reason: '急诊摆药后勤门邻接玻璃窗及外墙转角，可用门垛不足。' },
    { at: [19.649, 13.1635], header: true, reason: '抢救区卫生间东门面向设备间旁窄通道，牌体贴本门门楣，从通道近处识别；不移到设备间外墙。' },
  ],
  2: [
    { at: [61.798, 6.899], wallMounts: [
      { outward: 1, x: 61.709, z: 7.830, yaw: -Math.PI / 2 },
    ], reason: '建筑15检验科办公室M1523南门垛有359毫米连续实墙，可放标准竖牌；北侧紧邻新风机房门，不能借用机房墙面或进入其门扇范围。' },
    { at: [4.9405, 35.399], wallMounts: [
      { outward: -1, x: 6.02, z: 35.31, yaw: Math.PI },
    ], reason: '恢复区公共入口左侧墙柱与实墙连续，可承托30×48厘米普通门牌；避开右侧谈话间转角，保留门前清晰视线。' },
    { at: [3.901, 33.8115], wallMounts: [
      { outward: -1, x: 3.99, z: 34.541, yaw: Math.PI / 2 },
    ], reason: '谈话间普通牌保持原安装面和位置，恢复区牌不得占用这处墙面。' },
    { at: [5.891, 38.574], wallMounts: [
      { outward: -1, x: 5.802, z: 37.894, yaw: Math.PI * 1.5 },
    ], reason: '从恢复区进入护士站时，门左侧360毫米实墙可容纳30×48厘米普通牌，距洞口30毫米，避开门右侧床头设备。' },
    { at: [-.8595, 31.001], reason: '洗消内侧一端为不足标准牌净宽的短墙垛，另一端与手术室弧形完成面相接，无完整正面安装和来向净空。' },
    { at: [14.290, 34.0045], guide: 'dsa', reason: 'DSA过道入口已有介入检查公共方向牌，不重复设置「刷手」房间名称牌。' },
    { at: [4.801, 23.749], guide: 'surgery', reason: '急诊手术室过道入口已有手术区公共方向牌，不重复设置「刷手准备」房间名称牌。' },
    { at: [18.489, 19.4735], reason: '输液治疗室入口两侧为护士站护理大屏及玻璃隔断，墙牌会与现有设施重叠。' },
    { at: [18.5, 22.2145], reason: '大型输液库入口邻接护士站大屏、固定玻璃及门框，缺少可独立安装的实墙段。' },
    { at: [0.08, 19.9495], reason: '儿科值班室门位于外墙窗带与房间转角处，门侧没有合适的完整实墙。' },
  ],
  3: [
    { at: [57.0695, 3.302], wallMounts: [
      { outward: 1, x: 56.417, z: 3.391, yaw: 0, scale: .8 },
    ], reason: '建筑16开水间M10门左侧消防栓柜边至门框外沿净宽约269毫米，可放240×384毫米完整竖牌，两侧各留约15毫米；不能越过右侧机房门垛。' },
    { at: [27.599, 12.7885], wallMounts: [
      { outward: 1, x: 27.69, z: 13.438, yaw: Math.PI / 2, scale: .8 },
    ], reason: '急诊治疗室门南侧300毫米墙垛可承托240×384毫米普通竖牌，两端各留30毫米，避开门框与护士站大屏。' },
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

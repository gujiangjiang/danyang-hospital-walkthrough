// Door centres identify the reviewed exceptions without changing the CAD door,
// its destination or the furnishings that make a wall plaque impractical.
export const ROOM_PLAQUE_EXCEPTIONS = {
  1: [
    { at: [7.5375, 0], guide: 'campus-northwest', reason: '北侧为室外院区连接出口，原有绿色院区导向识别；这里不是污物电梯厅入口，不新增错误的房间牌。' },
    { at: [28.503, 17.299], keepHeader: true, reason: '库房门侧转角位于抢救区护士站工作台内侧，门牌来向被工作台占用。' },
    { at: [1.405, 21.7845], reason: '胸痛卒中科值班室入口紧邻外窗和转角，诊室内侧没有足够的连续安装墙面。' },
    { at: [1.405, 13.7925], reason: '心电科值班室入口邻接外窗和短墙垛，最小牌体与门框无法同时留足边距。' },
    { at: [1.0855, 3.302], reason: '急诊摆药后勤门邻接玻璃窗及外墙转角，可用门垛不足。' },
  ],
  2: [
    { at: [18.489, 19.4735], reason: '输液治疗室入口两侧为护士站护理大屏及玻璃隔断，墙牌会与现有设施重叠。' },
    { at: [18.5, 22.2145], reason: '大型输液库入口邻接护士站大屏、固定玻璃及门框，缺少可独立安装的实墙段。' },
    { at: [0.08, 19.9495], reason: '儿科值班室门位于外墙窗带与房间转角处，门侧没有合适的完整实墙。' },
  ],
  3: [
    { at: [63.087, 10.501], keepHeader: true, reason: '309房入口来向紧邻308房床位和围帘，墙牌会进入床旁区域并被围帘遮挡。' },
    { at: [59.400, 8.1], keepHeader: true, reason: '308房卫浴内侧次门旁是淋浴区，墙牌与花洒冲突；病房公共入口另设新墙牌。' },
    { at: [56.398, 10.59], keepHeader: true, reason: '310房入口门侧已有护理信息屏，余下墙段的来向被转角及门扇遮住。' },
    { at: [15.1005, 39.601], reason: 'EICU办公室门旁为连续玻璃及短门垛，无法承托最小尺寸墙牌。' },
  ],
};

export function roomPlaqueException(floor, edge) {
  return ROOM_PLAQUE_EXCEPTIONS[floor.id]?.find(({ at: [x, z] }) => Math.hypot(edge.x - x, edge.z - z) < .015);
}

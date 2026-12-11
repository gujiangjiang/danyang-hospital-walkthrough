// 建筑14 WINDOW1903–1908、建筑15 WINDOW2308–2313、建筑16 WINDOW2287–2292。
// 用户实拍及构造说明：三层室内均由地面开至吊顶，内侧设落地栏杆。
// 外玻璃沿用原分格基准、间距和材质；屋面+13.50、顶部+12.00，
// 底部+1.50使整条玻璃上下各留1.50米，独立于内侧全高开口。
export const TRIAGE_CURTAIN = { a: [25.638, 43.058], b: [26.91, 41.786],
  bottom: 1.50, top: 12, gridOrigin: .86, panelHeight: (11.52 - .86) / 12,
  glassOffset: .144, guardHeight: 1.10 };

export function isTriageCurtainWindow(floor, window) {
  return floor.id >= 1 && floor.id <= 3 && window.outside
    && Math.hypot(window.a[0] - TRIAGE_CURTAIN.a[0], window.a[1] - TRIAGE_CURTAIN.a[1]) < .03
    && Math.hypot(window.b[0] - TRIAGE_CURTAIN.b[0], window.b[1] - TRIAGE_CURTAIN.b[1]) < .03;
}

// 建筑14 WINDOW1903–1908、建筑15 WINDOW2308–2313、建筑16 WINDOW2287–2292。
// 用户实拍：同一外幕墙覆盖三层洞口，洞内仅设防护栏杆。
export const TRIAGE_CURTAIN = { a: [25.638, 43.058], b: [26.91, 41.786],
  bottom: .86, top: 11.52, panels: 12, glassOffset: .144 };

export function isTriageCurtainWindow(floor, window) {
  return floor.id >= 1 && floor.id <= 3 && window.outside
    && Math.hypot(window.a[0] - TRIAGE_CURTAIN.a[0], window.a[1] - TRIAGE_CURTAIN.a[1]) < .03
    && Math.hypot(window.b[0] - TRIAGE_CURTAIN.b[0], window.b[1] - TRIAGE_CURTAIN.b[1]) < .03;
}

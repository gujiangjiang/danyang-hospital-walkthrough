// 建筑14 WINDOW1903–1908、建筑15 WINDOW2308–2313、建筑16 WINDOW2287–2292。
// 用户实拍及构造说明：三层室内均由地面开至吊顶，内侧设落地栏杆。
// 外玻璃沿用原分格基准、间距和材质；屋面+13.50、顶部+12.00，
// 底部+1.50使整条玻璃上下各留1.50米，独立于内侧全高开口。
export const TRIAGE_CURTAIN = { a: [25.638, 43.058], b: [26.91, 41.786],
  bottom: 1.50, top: 12, gridOrigin: .86, panelHeight: (11.52 - .86) / 12,
  glassOffset: .144, guardHeight: 1.10, guardSetback: .16, guardOverhang: .10 };

// The first-floor decorative frame is farther indoors than the CAD reveal.
// Its opening sets that floor's guard span and mounting plane.
export const TRIAGE_BACKDROP = { x: 25.40, z: 42.10, yaw: -3 * Math.PI / 4,
  width: 3.23, left: -1.37, right: .645 };

export function triageGuardrailLayout(floor, window) {
  const [ax, az] = window.a, [bx, bz] = window.b;
  const length = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / length, nz = (bx - ax) / length;
  let x = (ax + bx) / 2, z = (az + bz) / 2;
  let width = length + .028, setback = window.depth / 2 + TRIAGE_CURTAIN.guardSetback;
  if (floor.id === 1) {
    const frame = TRIAGE_BACKDROP, centre = (frame.left + frame.right) / 2;
    x = frame.x + centre * Math.cos(frame.yaw);
    z = frame.z - centre * Math.sin(frame.yaw);
    width = frame.right - frame.left;
    setback = TRIAGE_CURTAIN.guardSetback;
  }
  return { x: x - nx * setback, z: z - nz * setback,
    width: width + TRIAGE_CURTAIN.guardOverhang * 2, yaw: -Math.atan2(bz - az, bx - ax) };
}

export function isTriageCurtainWindow(floor, window) {
  return floor.id >= 1 && floor.id <= 3 && window.outside
    && Math.hypot(window.a[0] - TRIAGE_CURTAIN.a[0], window.a[1] - TRIAGE_CURTAIN.a[1]) < .03
    && Math.hypot(window.b[0] - TRIAGE_CURTAIN.b[0], window.b[1] - TRIAGE_CURTAIN.b[1]) < .03;
}

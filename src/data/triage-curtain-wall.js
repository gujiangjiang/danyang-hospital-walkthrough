// 建筑14 WINDOW1903–1908、建筑15 WINDOW2308–2313、建筑16 WINDOW2287–2292。
// 用户实拍及构造说明：一层采用平墙窗下墙及大理石窗台，二三层设落地栏杆。
// 外玻璃沿用原分格基准、间距和材质；顶部+12.00，一层底部降至+1.10。
export const TRIAGE_CURTAIN = { a: [25.638, 43.058], b: [26.91, 41.786],
  bottom: 1.10, top: 12, sillThickness: .03, gridOrigin: .86, panelHeight: (11.52 - .86) / 12,
  glassOffset: .144, guardHeight: 1.10, guardSetback: .16, guardOverhang: .10 };

// The first-floor sill meets the room face of the decorative piers.
export const TRIAGE_BACKDROP = { x: 25.40, z: 42.10, yaw: -3 * Math.PI / 4,
  width: 3.23, left: -1.37, right: .645, depth: .10 };

export function triageSillFootprint(window) {
  const frame = TRIAGE_BACKDROP, c = Math.cos(frame.yaw), s = Math.sin(frame.yaw);
  const front = [frame.left, frame.right].map(x => [
    frame.x + x * c + frame.depth / 2 * s, frame.z - x * s + frame.depth / 2 * c]);
  const [a, b] = [window.a, window.b], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  // Meet the back of the exterior stone apron, without covering its face.
  const nx = -(b[1] - a[1]) / length, nz = (b[0] - a[0]) / length;
  return [[...front, ...[a, b].map(p => [p[0] + nx * .108, p[1] + nz * .108])]];
}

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

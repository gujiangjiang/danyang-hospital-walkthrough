// 建筑14 WINDOW1903–1908、建筑15 WINDOW2308–2313、建筑16 WINDOW2287–2292。
// 用户实拍及构造说明：一层采用平墙窗下墙及大理石窗台，二三层设落地栏杆。
// 外玻璃沿用原分格基准、间距和材质；顶部+12.00，一层底部降至+1.10。
export const TRIAGE_CURTAIN = { a: [25.638, 43.058], b: [26.91, 41.786],
  bottom: 1.10, top: 12, sillThickness: .02, gridOrigin: .86, panelHeight: (11.52 - .86) / 12,
  glassOffset: .144, guardHeight: 1.10, guardSetback: .16, guardOverhang: .10,
  guardBendRadius: .08, guardEmbed: .04 };

// Interior frosted backdrop; the original window sill is a separate assembly.
export const TRIAGE_BACKDROP = { x: 25.40, z: 42.10, yaw: -3 * Math.PI / 4,
  width: 3.23, depth: .092 };

// 建筑14 F1-H10: column edge z=39.722 to diagonal junction z=41.051.
// Approved wall-mounted preview: about 75 mm at each side, 10° downward tilt.
export const TRIAGE_CALL_DISPLAY = { hydrantId: 'F1-H10', y: 2.57,
  width: 1.18, height: .68, depth: .055, screenWidth: 1.144, faceZ: .0287,
  wallOffset: .115, horizontalOffset: -.0226, tiltDegrees: 10 };

export function triageSillFootprint(window) {
  const [a, b] = [window.a, window.b], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  // Confine the sill to the 240 mm window reveal. The decorative wall sits
  // farther indoors and must never determine this small slab's depth.
  const nx = -(b[1] - a[1]) / length, nz = (b[0] - a[0]) / length;
  return [[...[a, b].map(p => [p[0] - nx * window.depth / 2, p[1] - nz * window.depth / 2]),
    ...[b, a].map(p => [p[0] + nx * .108, p[1] + nz * .108])]];
}

export function triageGuardrailLayout(floor, window) {
  if (floor.id === 1) return null;
  const [ax, az] = window.a, [bx, bz] = window.b;
  const length = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / length, nz = (bx - ax) / length;
  const x = (ax + bx) / 2, z = (az + bz) / 2;
  const width = length + .028, setback = window.depth / 2 + TRIAGE_CURTAIN.guardSetback;
  return { x: x - nx * setback, z: z - nz * setback,
    width: width + TRIAGE_CURTAIN.guardOverhang * 2, yaw: -Math.atan2(bz - az, bx - ax),
    wallDistance: TRIAGE_CURTAIN.guardSetback };
}

export function isTriageCurtainWindow(floor, window) {
  return floor.id >= 1 && floor.id <= 3 && window.outside
    && Math.hypot(window.a[0] - TRIAGE_CURTAIN.a[0], window.a[1] - TRIAGE_CURTAIN.a[1]) < .03
    && Math.hypot(window.b[0] - TRIAGE_CURTAIN.b[0], window.b[1] - TRIAGE_CURTAIN.b[1]) < .03;
}

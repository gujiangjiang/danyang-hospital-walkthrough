const WEST = Math.PI / 2, EAST = -WEST;

// Building 16 bed centres and head directions. Room/bed identifiers are a
// furnishing preview, shared by room names, door signs and bedside displays.
const rows = (x, yaw, zs, cabinetSide = 1) => zs.map(z => ({ x, z, yaw, cabinetSide }));

// Beds on the same headwall and facing the same way form one visual row.
// Opposite rows in a room keep their own cabinet-side choice.
export function wardBedRows(room) {
  const groups = new Map();
  for (const bed of room.beds) {
    const wall = bed.x * Math.sin(bed.yaw) + bed.z * Math.cos(bed.yaw);
    const key = `${bed.yaw.toFixed(4)}/${wall.toFixed(2)}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(bed);
  }
  return [...groups.values()];
}

export const WARD_ROOMS = [
  { code: '301', door: [19.344, 5.700], beds: rows(17.93, WEST, [2.49, 4.14]) },
  { code: '302', door: [21.4525, 5.700], beds: rows(22.92, EAST, [2.49, 4.14]) },
  { code: '303', door: [26.494, 5.700], beds: rows(25.09, WEST, [2.49, 4.14]) },
  { code: '304', door: [30.0925, 5.700], beds: rows(28.89, WEST, [2.49, 4.14]) },
  { code: '305', door: [44.494, 5.700], beds: rows(43.21, WEST, [1.91, 3.50]) },
  // Keep the south low cabinet's front accessible from inside 306.
  { code: '306', door: [46.704, 5.700], beds: rows(47.91, EAST, [1.91, 3.50], -1) },
  { code: '307', door: [51.877, 5.700], beds: rows(50.55, WEST, [1.91, 3.50]) },
  // The two beds facing the east window receive services on the adjacent
  // side wall. All beds retain the same full-length frame.
  { code: '308', door: [56.398, 6.685], beds: [
    { x: 64.88, z: 7.76, yaw: EAST, cabinetSide: -1 }, { x: 64.88, z: 9.57, yaw: EAST, headwallYaw: Math.PI }] },
  { code: '309', door: [63.087, 10.501], beds: [...rows(61.13, WEST, [11.61, 13.30]),
    { x: 64.88, z: 11.61, yaw: EAST, headwallYaw: 0, cabinetSide: -1 }, ...rows(64.88, EAST, [13.30])] },
  { code: '310', door: [56.398, 10.590], beds: rows(58.91, EAST, [12.28, 14.26]) },
  { code: '311', door: [52.798, 15.801], beds: rows(55.32, EAST, [16.36, 17.97]) },
  { code: '312', door: [51.877, 16.800], beds: rows(50.28, WEST, [18.27, 19.96, 21.64]) },
  { code: '313', door: [46.518, 16.800], beds: rows(48.02, EAST, [19.45, 21.68]) },
  { code: '314', door: [44.6805, 16.800], beds: rows(43.12, WEST, [18.27, 19.96, 21.64]) },
  { code: '315', door: [39.319, 16.800], beds: rows(40.90, EAST, [18.27, 19.96, 21.64]) },
  // The entrance already shifts 316-01 south. Shift the middle bed 150 mm
  // south to balance both gaps for full-size cabinets on one side of the row.
  { code: '316', door: [37.488, 16.800], beds: rows(35.93, WEST, [18.01, 19.93, 21.45]) },
  { code: '317', door: [33.879, 16.800], beds: rows(32.28, WEST, [18.27, 19.96, 21.64]) },
  { code: '318', door: [27.5995, 16.800], beds: [...rows(25.13, WEST, [18.81, 20.93]), ...rows(30.14, EAST, [18.27, 19.96, 21.64])] },
].map(room => ({ ...room, title: room.code + '房', beds: room.beds.map((bed, index) => ({ ...bed,
  room: room.code, number: String(index + 1).padStart(2, '0'), patient: `患者${String(index + 1).padStart(2, '0')}`,
})) }));

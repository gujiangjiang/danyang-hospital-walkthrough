import { rectangle, span } from '../scene/spatial/polygons.js';

// Preview enclosures around the registered lift axes. These partitions limit
// access to unfinished floors; they are not traced ward-room walls from CAD.
const LOBBIES = [
  { id: 'emergency', name: '急诊电梯厅', bounds: [7.55, 8.40, 10.11, 13.38], lifts: ['JZ1', 'JZ2'], exit: 3 },
  { id: 'service', name: '污物电梯厅', bounds: [10.25, 2.82, 13.469, 5.10], lifts: ['DT5'], exit: 3 },
  { id: 'inpatient', name: '病员电梯厅', bounds: [38.11, 9.60, 43.301, 14.30], lifts: ['DT1', 'DT2', 'DT3', 'DT4'], exit: 2 },
];

export function transportAccess(floor) {
  const lobbies = [], walls = [], doors = [];
  for (const definition of LOBBIES) {
    const lifts = floor.lifts.filter(lift => definition.lifts.includes(lift.id));
    if (!lifts.length) continue;
    const bounds = [...definition.bounds];
    if (floor.id === 0 && definition.id === 'inpatient') bounds[0] = 38.30;
    const [x, z, X, Z] = bounds, ring = [[x, z], [X, z], [X, Z], [x, Z]];
    const lobby = { ...definition, bounds, polygon: [ring], lifts: lifts.map(lift => lift.id) };
    lobbies.push(lobby);
    for (let i = 0; i < ring.length; i++) {
      const edge = span(ring[i], ring[(i + 1) % ring.length]);
      const gaps = [];
      for (const lift of lifts) {
        const dx = lift.front[0] - ring[i][0], dz = lift.front[1] - ring[i][1];
        if (Math.abs(dx * edge.dz - dz * edge.dx) > .01) continue;
        const at = dx * edge.dx + dz * edge.dz;
        gaps.push([at - lift.width / 2 - .13, at + lift.width / 2 + .13]);
      }
      if (i === definition.exit) {
        const middle = edge.length / 2, width = 1.20;
        const a = [edge.x - edge.dx * width / 2, edge.z - edge.dz * width / 2];
        const b = [edge.x + edge.dx * width / 2, edge.z + edge.dz * width / 2];
        doors.push({ a, b, depth: .14, type: 'locked', lobby: definition.id, name: `${definition.name}出口`,
          normal: [-edge.dz, edge.dx] });
        gaps.push([middle - width / 2, middle + width / 2]);
      }
      let start = 0;
      const addWall = end => {
        if (end - start > .001) walls.push([rectangle(ring[i][0] + edge.dx * (start + end) / 2,
          ring[i][1] + edge.dz * (start + end) / 2, end - start, .14, edge.yaw)]);
      };
      for (const [a, b] of gaps.sort((a, b) => a[0] - b[0])) {
        addWall(Math.max(start, Math.min(edge.length, a)));
        start = Math.max(start, Math.min(edge.length, b));
      }
      addWall(edge.length);
    }
  }
  for (const stair of floor.stairs) {
    const [x, north, , south] = stair.bounds, z = (north + south) / 2;
    doors.push({ a: [x, z - .525], b: [x, z + .525], normal: [1, 0], depth: .14,
      type: 'locked', name: `${stair.id}楼梯间出口`, stair: stair.id });
  }
  return { lobbies, walls, doors };
}

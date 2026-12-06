import { facadeSegments, polygonEdges, rectangle } from './geometry.js';

// 建筑14探视门厅 / 建筑15门厅上空. The inner windows and the separate
// fire wall are both visible across this void, even from an inactive floor.
// Include the 0.54 m-deep north assembly and its column/jamb returns.
export function lobbyFaces(floor, a, b) {
  if (![1, 2].includes(floor?.id)) return [{ a, b }];
  const xs = floor.atrium.map(p => p[0]), zs = floor.atrium.map(p => p[1]);
  const x = Math.min(...xs), X = Math.max(...xs), z = Math.min(...zs), Z = Math.max(...zs);
  const envelope = [rectangle((x + X) / 2, (z + Z) / 2, X - x + 1.44, Z - z + 1.44)];
  return facadeSegments(a, b, envelope).map(({ outside, ...face }) => ({ ...face, lobby: !outside }));
}

export const bordersLobby = (floor, polygon) => polygonEdges(polygon)
  .some(([a, b]) => lobbyFaces(floor, a, b).some(face => face.lobby));

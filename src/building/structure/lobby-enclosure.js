import source from '../../data/generated/plan-data.json';
import { boundaryDistanceSq, facadeSegments, inPolygon, polygonEdges, rectangle } from '../../scene/spatial/polygons.js';

const bounds = polygon => {
  const xs = polygon[0].map(p => p[0]), zs = polygon[0].map(p => p[1]);
  return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
};
const centre = ([a, b, c, d]) => [(a + c) / 2, (b + d) / 2];

// 建筑14 COLUMN1278/1334/1336/1175 and 建筑15 COLUMN2010/2060/2068/2062.
// The two drawings differ by 30–62 mm at the side piers, and the upper SE
// corner has a wider return. Box the existing outlines in one continuous
// finish instead of extruding two incompatible, open-ended skins. The source
// CAD column fills remain untouched in plan-data.json.
export const LOBBY_PIERS = source.floors[0].columns.flatMap((polygon, index) => {
  const lower = bounds(polygon), [x, z] = centre(lower);
  if (z < 24 || z > 30 || Math.min(Math.abs(x - 34.864), Math.abs(x - 48.764)) > .5) return [];
  const upper = source.floors[1].columns.map((p, i) => ({ index: i, bounds: bounds(p) }))
    .find(p => Math.hypot(...centre(p.bounds).map((v, i) => v - [x, z][i])) < .35);
  if (!upper) throw new Error('门厅跨层柱缺少相接的原图轮廓');
  const box = [Math.min(lower[0], upper.bounds[0]), Math.min(lower[1], upper.bounds[1]),
    Math.max(lower[2], upper.bounds[2]), Math.max(lower[3], upper.bounds[3])];
  return [{ indices: { 1: index, 2: upper.index }, bounds: box,
    polygon: [rectangle(...centre(box), box[2] - box[0], box[3] - box[1])] }];
});

// 建筑14 PM-完成面13382–13399: each outer outline wraps the main column
// together with its smaller south projection. The rounded finish stops at
// the first-storey spandrel; the original upper window jambs remain clear.
export const LOBBY_COLUMN_SLEEVES = [
  { name: '探视门厅 · 西侧整体圆角包柱', bounds: [37.753, 22.081, 39.044, 23.897] },
  { name: '探视门厅 · 东侧整体圆角包柱', bounds: [44.903, 22.030, 46.296, 23.948] },
].map(spec => {
  const [x, z, X, Z] = spec.bounds, r = .059;
  const corners = [[X - r, Z - r], [x + r, Z - r], [x + r, z + r], [X - r, z + r]];
  const polygon = [corners.flatMap(([a, b], corner) => Array.from({ length: 13 }, (_, i) => {
    const angle = (corner + i / 12) * Math.PI / 2;
    return [a + r * Math.cos(angle), b + r * Math.sin(angle)];
  }))];
  const indices = source.floors[0].columns.flatMap((column, i) =>
    inPolygon(polygon, ...centre(bounds(column))) ? [i] : []);
  if (indices.length !== 2) throw new Error('门厅包柱须覆盖图纸大柱及其相邻小柱：' + spec.name);
  return { ...spec, polygon, indices };
});

export function lobbyColumns(floor) {
  const columns = [], canopyColumnIndices = [];
  for (const [i, polygon] of floor.columns.entries()) {
    const sleeve = floor.id === 1 && LOBBY_COLUMN_SLEEVES.find(spec => spec.indices.includes(i));
    if (sleeve && sleeve.indices[0] !== i) continue;
    const pier = LOBBY_PIERS.find(spec => spec.indices[floor.id] === i);
    if (floor.canopyColumnIndices?.includes(i)) canopyColumnIndices.push(columns.length);
    columns.push(sleeve?.polygon ?? pier?.polygon ?? polygon);
  }
  return { columns, canopyColumnIndices };
}

// Trim wall skins covered by a continuous pier, including coincident faces.
// Keeping the old skin under its new finish would leave a second coplanar
// surface along the return. Split at the measured rectangle boundaries.
export function lobbyWallFaces(floor, face) {
  if (![1, 2].includes(floor?.id)) return [face];
  let pieces = [face];
  const finishes = floor.id === 1 ? [...LOBBY_PIERS, ...LOBBY_COLUMN_SLEEVES] : LOBBY_PIERS;
  for (const { bounds: [x, z, X, Z] } of finishes) pieces = pieces.flatMap(part => {
    const delta = part.b.map((v, i) => v - part.a[i]), cuts = [0, 1];
    for (const [axis, values] of [[0, [x, X]], [1, [z, Z]]]) {
      if (Math.abs(delta[axis]) < 1e-9) continue;
      for (const value of values) {
        const t = (value - part.a[axis]) / delta[axis];
        if (t > 0 && t < 1) cuts.push(t);
      }
    }
    cuts.sort((a, b) => a - b);
    const at = t => part.a.map((v, i) => v + delta[i] * t);
    return cuts.slice(0, -1).flatMap((start, i) => {
      const end = cuts[i + 1], [a, b] = at((start + end) / 2);
      if (end - start < 1e-8 || a >= x - 1e-7 && a <= X + 1e-7 && b >= z - 1e-7 && b <= Z + 1e-7) return [];
      return [{ ...part, a: at(start), b: at(end) }];
    });
  });
  return pieces;
}

// The user confirmed that these are see-through interior windows. Carry the
// preview aperture through the separate room-side AAC line too, keeping the
// original masonry below/above it. This is a fit-out override, not a change
// to the CAD source or a claim about the glazing's fire rating.
export function lobbyWindowReveal(window) {
  return window.lobbyWindow ? { near: 22.648 - window.a[1], far: window.depth / 2 } : null;
}

export function lobbyWindowRecesses(floor) {
  return floor.windows.filter(w => w.lobbyWindow).flatMap(w => [22.648, 22.830].map(z => ({
    x: (w.a[0] + w.b[0]) / 2, z, width: Math.abs(w.b[0] - w.a[0]), low: 0, high: 4.5,
  })));
}

// Visibility through these windows is reciprocal. Derive all adjoining rooms
// from their measured room-side edges, including the changing room at the
// east end, rather than depending on room names or the observer's floor.
const upperRooms = source.floors[1].rooms.filter(polygon => polygonEdges(polygon).some(([a, b]) =>
  source.floors[1].windows.filter(window => window.lobbyWindow).some(window => {
    const roomSide = window.a[1] + lobbyWindowReveal(window).near;
    return Math.abs(a[1] - roomSide) < .10 && Math.abs(b[1] - roomSide) < .10
      && Math.max(a[0], b[0]) > window.a[0] && Math.min(a[0], b[0]) < window.b[0];
  })));
const atrium = [source.floors[0].atrium], atriumBounds = bounds(atrium);
const lowerRoom = source.floors[0].rooms.find(polygon => inPolygon(polygon, ...centre(atriumBounds))) ?? atrium;
const lobbyRooms = { 1: [lowerRoom], 2: upperRooms };
const upperBounds = upperRooms.map(bounds);
// Include the open reception area north of the void: it and its guide desk
// can be seen when looking down from an upper window.
const lobbyTaskBounds = { 1: [[atriumBounds[0], Math.min(...upperBounds.map(box => box[1])),
  atriumBounds[2], atriumBounds[3]]], 2: upperBounds };

export function lobbyVisibleFrom(floor, position, margin = .8) {
  // Prepare before crossing the room entrance. Keep the whole connected
  // volume while inside so turning the camera cannot uncover unloaded detail.
  return lobbyRooms[floor]?.some(polygon => inPolygon(polygon, position.x, position.z)
    || boundaryDistanceSq(polygon, position.x, position.z) <= margin ** 2) ?? false;
}

export function visibleThroughLobbyWindow(task) {
  const [x, z, X, Z] = task.bounds;
  return lobbyTaskBounds[task.world.floor.id]?.some(box => x < box[2] && X > box[0] && z < box[3] && Z > box[1]) ?? false;
}

// 建筑14探视门厅 / 建筑15门厅上空. The inner windows and the separate
// window reveals are visible across this void, even from an inactive floor.
// Include the 0.54 m-deep north assembly and its column/jamb returns.
export function lobbyFaces(floor, a, b) {
  if (![1, 2].includes(floor?.id)) return [{ a, b }];
  const xs = floor.atrium.map(p => p[0]), zs = floor.atrium.map(p => p[1]);
  const x = Math.min(...xs), X = Math.max(...xs), z = Math.min(...zs), Z = Math.max(...zs);
  const envelope = [rectangle((x + X) / 2, (z + Z) / 2, X - x + 1.44, Z - z + 1.44)];
  return facadeSegments(a, b, envelope).flatMap(({ a, b, outside }) => {
    // The wider envelope controls visibility and wall height. Only the face
    // actually looking over the second-floor opening has no floor to trim.
    if (floor.id === 2 && !outside) return facadeSegments(a, b, [floor.atrium])
      .map(part => ({ a: part.a, b: part.b, lobby: true, overAtrium: !part.outside }));
    return [{ a, b, lobby: !outside }];
  });
}

export const bordersLobby = (floor, polygon) => polygonEdges(polygon)
  .some(([a, b]) => lobbyFaces(floor, a, b).some(face => face.lobby));

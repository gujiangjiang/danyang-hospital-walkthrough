import { MAT } from '../../render/materials/palette.js';
import { finish } from '../../render/materials/finishes.js';
import { surface } from '../../render/geometry/mesh-primitives.js';
import { facadeSegments, polygonEdges, rectangle, span, wallContinuity } from '../../scene/spatial/polygons.js';
import { STOREY } from '../../data/floor-levels.js';
import { bordersStair } from '../vertical/stair-enclosure.js';
import { clinicalWallFace } from '../clinical/shell.js';
import { windowFrame, windowProfile } from '../openings/window-assemblies.js';
import { windowFrameMiters } from '../openings/frame-miters.js';
import { bordersLobby, lobbyWallFaces } from './lobby-enclosure.js';
import { skinTop } from './level-height.js';
import { lobbySpandrel, buildLobbyColumnSleeve } from './lobby-details.js';
import { enclosureFaces, wallFinish, drawSides, enclosureEdge, sides } from './wall-faces.js';

const onExterior = (poly, facade) => polygonEdges(poly)
  .some(([a, b]) => facadeSegments(a, b, facade).some(face => face.outside));

export function* walls(group, floor, collision, recesses, incremental) {
  // The lightwell is an exterior facade too. Its walls and columns must meet
  // the next slab instead of stopping above the interior suspended ceiling.
  const facade = [floor.slab[0][0], floor.court];
  const materialEnvelope = floor.facade ?? facade;
  const structureTop = skinTop;
  const stairLevel = floor.stairFinishFloor ?? floor.id;
  // Openings are absent from floor.walls, but their measured sill/head planes
  // still continue the adjoining pier. Ignoring them leaves a metal stripe on
  // a flush window-side column. These footprints classify finishes only: no
  // glass or doorway is filled in and no collision/structural edge is moved.
  const openingPlanes = floor.windows.map(window => {
    const { body, depth } = windowProfile(floor, window);
    return [rectangle(body.x, body.z, body.length, depth, body.yaw)];
  });
  for (const opening of [...floor.doors, ...floor.passages || []]) {
    const edge = span(opening.a, opening.b);
    openingPlanes.push([rectangle(edge.x, edge.z, edge.length, opening.depth || .18, edge.yaw)]);
  }
  // 建筑16 COLUMN2246 projects 21.17 mm past WALL4368/2612 opposite the
  // duty rooms. Keep that real offset; shallow (<=25 mm) returns use the wall
  // finish rather than exaggerating it with a full-height contrasting wrap.
  const continuesWall = wallContinuity([...floor.walls, ...openingPlanes, ...floor.glassPartitions || []], { tolerance: .025 });
  let processed = 0;
  for (const poly of floor.walls) {
    if (incremental && ++processed % 8 === 0) yield;
    const exterior = onExterior(poly, materialEnvelope);
    const faces = enclosureFaces(poly, materialEnvelope, floor).flatMap(face => lobbyWallFaces(floor, face)).map(face =>
      ({ ...face, clinical: clinicalWallFace(floor, face.a, face.b) }));
    // Stair landing ceilings stop at the slab edges. Keep the full-height
    // enclosure behind them and through the open stair and atrium volumes.
    const top = faces.some(face => face.stair || face.lobby) ? STOREY : exterior ? structureTop : floor.ceiling + .09;
    wallFinish(group, faces, top, recesses, stairLevel);
    collision.add(poly);
  }
  for (const [index, poly] of floor.columns.entries()) {
    if (incremental && ++processed % 8 === 0) yield;
    if (floor.canopyColumnIndices?.includes(index)) continue;
    if (floor.openColonnade?.columnIndices.includes(index)) { collision.add(poly); continue; }
    if (buildLobbyColumnSleeve(group, floor, poly)) { collision.add(poly); continue; }
    const exterior = onExterior(poly, materialEnvelope);
    const top = bordersStair(poly) || bordersLobby(floor, poly) ? STOREY : exterior ? structureTop : floor.ceiling + .14;
    const flush = [], other = [];
    for (const [a, b] of polygonEdges(poly)) {
      const flat = continuesWall(a, b);
      for (const face of enclosureEdge(a, b, materialEnvelope, floor)) {
        face.clinical = clinicalWallFace(floor, face.a, face.b);
        const faces = flat && !face.outside ? flush : other;
        faces.push(face);
      }
    }
    wallFinish(group, [...flush.filter(face => !face.lobby), ...other.filter(face => face.clinical)], top, recesses, stairLevel);
    // A double-height pier has one continuous painted finish. Per-storey
    // skirtings/metal guards would otherwise float 4.5 m above the floor.
    drawSides(group, [...flush, ...other].filter(face => face.lobby && !face.clinical), 0, top, MAT.wall, skinTop);
    const ordinary = other.filter(face => !face.clinical && !face.lobby);
    drawSides(group, ordinary, 0, .12, finish.skirting, skinTop, stairLevel);
    drawSides(group, ordinary, .12, 1.02, finish.columnGuard, skinTop, stairLevel);
    drawSides(group, ordinary, 1.02, top, finish.cladding, skinTop, stairLevel);
    if (top !== STOREY) surface(group, poly, top, finish.cladding);
    collision.add(poly);
  }

  lobbySpandrel(group, floor);
  for (const poly of floor.partitions || []) {
    sides(group, poly, 0, 2.02, finish.panel);
    surface(group, poly, 2.02, finish.frame);
    collision.add(poly);
  }
  const partitionFrames = floor.glassPartitionFrames ?? [];
  const partitionMiters = windowFrameMiters({ ...floor, windows: partitionFrames });
  for (const [index, poly] of (floor.glassPartitions || []).entries()) {
    const sill = floor.id === 3 ? .90 : .065;
    const head = floor.ceiling + .025;
    if (sill > .065) {
      sides(group, poly, 0, sill - .028, finish.panel);
      sides(group, poly, sill - .028, sill, MAT.corian);
      surface(group, poly, sill, MAT.corian);
    } else {
      sides(group, poly, 0, sill, finish.frame);
      surface(group, poly, sill, finish.frame);
    }
    collision.add(poly);
    const frame = partitionFrames[index];
    if (frame) {
      windowFrame(group, span(frame.a, frame.b), sill, head, frame.frameDepth, finish.glass,
        { kind: 'partition', index, miter: partitionMiters.get(frame)?.frame, name: '固定玻璃隔墙 · 一体总成' });
      continue;
    }
    const long = poly[0].reduce((best, point, i, ring) => {
      const edge = span(point, ring[(i + 1) % ring.length]);
      return edge.length > best.length ? edge : best;
    }, { length: 0 });
    const xs = poly[0].map(p => p[0]), zs = poly[0].map(p => p[1]);
    const x = (Math.min(...xs) + Math.max(...xs)) / 2;
    const z = (Math.min(...zs) + Math.max(...zs)) / 2;
    const depth = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
    windowFrame(group, { ...long, x, z }, sill, head, Math.min(.08, depth), finish.glass,
      { kind: 'partition', index, name: '固定玻璃隔墙 · 一体总成' });
  }
}

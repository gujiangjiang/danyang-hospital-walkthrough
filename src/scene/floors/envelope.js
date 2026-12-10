import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { finish } from '../../render/materials/finishes.js';
import { batch } from '../../render/geometry/batch.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { boundaryDistanceSq, rectangle, span } from '../spatial/polygons.js';
import { CollisionMap } from '../spatial/collision-map.js';
import { STOREY } from '../../data/floor-levels.js';
import { outdoorSurfaces } from '../spatial/outdoor-surfaces.js';
import { buildColonnade } from '../../building/exterior/colonnade.js';
import { buildWindowSurrounds } from '../../building/exterior/window-surrounds.js';
import { bordersLobby, lobbyWallFaces, lobbyWindowRecesses } from '../../building/structure/lobby-enclosure.js';
import { walkDecks, addCourtyardObstacles } from '../../building/exterior/walk-decks.js';
import { buildFloorSlabs, buildTerraceRoofs } from '../../building/structure/slabs.js';
import { lobbySpandrel, buildLobbyColumnSleeve } from '../../building/structure/lobby-details.js';
import { glazing } from '../../building/openings/glazing.js';
import { windowFrameMiters } from '../../building/openings/frame-miters.js';
import { enclosureFaces, wallFinish, drawSides } from '../../building/structure/wall-faces.js';
import { skinTop } from '../../building/structure/level-height.js';
import { cladOpening, openingFootprint } from '../../building/openings/opening-returns.js';

// Distant floors retain their measured exterior, window openings and slab,
// plus enclosures visible across stair shafts and the double-height lobby,
// not hundreds of interior doors, signs or equipment. The detailed original
// model replaces this envelope when walking, riding or jumping to the floor.
export function buildFloorEnvelope(floor) {
  const group = new THREE.Group(), envelope = new THREE.Group();
  group.name = `${floor.id}F floor model`; envelope.name = `${floor.id}F 远景建筑外壳`;
  group.position.y = floor.y; group.add(envelope);
  // Exterior paving and steps remain visible through windows on other floors.
  walkDecks(envelope, floor);
  const facade = floor.facade ?? [floor.slab[0][0], floor.court];
  const recesses = lobbyWindowRecesses(floor);
  buildFloorSlabs(envelope, floor);
  for (const [key, polygons] of [['walls', floor.walls], ['columns', floor.columns.filter((p, i) => !floor.canopyColumnIndices?.includes(i)
    && !floor.openColonnade?.columnIndices.includes(i))]]) for (const poly of polygons) {
    if (key === 'columns' && buildLobbyColumnSleeve(envelope, floor, poly)) continue;
    const faces = enclosureFaces(poly, facade, floor).flatMap(face => key === 'walls' ? lobbyWallFaces(floor, face) : [face])
      .filter(face => face.outside || face.stair || face.lobby);
    const top = faces.some(face => face.stair || face.lobby) ? STOREY : skinTop;
    // Use the same reveal cutouts as the active floor. The distant shell must
    // never put a solid backing into a window as its room is unloaded.
    if (recesses.length) wallFinish(envelope, faces, top, recesses, floor.id);
    else {
      wallFinish(envelope, faces.filter(face => face.stair), top, [], floor.id);
      drawSides(envelope, faces.filter(face => !face.stair), 0, top, MAT.wall, skinTop);
    }
  }
  const collision = new CollisionMap([...floor.slab, ...outdoorSurfaces(floor).map(deck => deck.polygon)]);
  addCourtyardObstacles(floor, collision);
  buildTerraceRoofs(envelope, floor);
  buildColonnade(envelope, floor, collision);
  lobbySpandrel(envelope, floor);
  const corners = w => Object.values(w.frameCorners ?? {});
  const facadeCorners = new Set(floor.windows.filter(w => w.outside).flatMap(corners));
  const windows = floor.windows.filter(w => w.outside || w.lobbyWindow || corners(w).some(id => facadeCorners.has(id)));
  glazing(envelope, { ...floor, windows, glazingJoints: [] }, new CollisionMap(floor.slab), false, windowFrameMiters(floor)).next();
  buildWindowSurrounds(envelope, floor);
  for (const item of floor.doors) {
    const edge = span(item.a, item.b);
    const lobby = bordersLobby(floor, [rectangle(edge.x, edge.z, edge.length, item.depth || .18, edge.yaw)]);
    if (!lobby && boundaryDistanceSq(facade, edge.x, edge.z) > .3 ** 2) continue;
    const high = item.height ?? 2.3;
    cladOpening(envelope, MAT.wall, openingFootprint(edge, item.depth || .18, facade), high, lobby ? STOREY : skinTop, facade);
    block(envelope, item.glazed || ['auto', 'entrance'].includes(item.type) ? finish.glass : finish.fireDoorLeaf,
      edge.x, high / 2, edge.z, edge.length, high, .04, edge.yaw);
  }
  batch(envelope);
  return { floor, group, envelope, collision, doors: [], doorControls: [], lights: [], exhibits: [], tasks: [],
    detailGroups: new Set(), taskStates: new Map(), overhead: envelope };
}

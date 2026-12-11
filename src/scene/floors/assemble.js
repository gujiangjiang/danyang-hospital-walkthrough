import * as THREE from 'three';
import { batchPhases } from '../../render/geometry/batch.js';
import { CollisionMap } from '../spatial/collision-map.js';
import { furnish } from '../placement/furnish-floor.js';
import { wayfinding } from '../../spaces/wayfinding/mounting.js';
import { floorWayfinding } from '../../spaces/wayfinding/floor-routes.js';
import { footSwitchRecesses } from '../../building/openings/medical-door-fitouts.js';
import { clinicalRecesses } from '../../building/clinical/layout.js';
import { buildClinicalShell } from '../../building/clinical/shell.js';
import { buildColonnade } from '../../building/exterior/colonnade.js';
import { buildWindowSurrounds } from '../../building/exterior/window-surrounds.js';
import { lobbyWindowRecesses } from '../../building/structure/lobby-enclosure.js';
import { buildFloorCeilings } from '../../building/ceilings/assemble.js';
import { walkDecks, addCourtyardObstacles } from '../../building/exterior/walk-decks.js';
import { buildFloorSlabs, buildTerraceRoofs } from '../../building/structure/slabs.js';
import { buildRoomFloorFinishes } from '../../building/finishes/room-floor-finishes.js';
import { buildFireCabinetRecesses } from '../../building/finishes/fire-cabinets.js';
import { buildTriageCallDisplayRecess } from '../../building/finishes/triage-call-display.js';
import { walls } from '../../building/structure/walls.js';
import { glazing } from '../../building/openings/glazing.js';
import { doors } from '../../building/openings/doors.js';
import { floorIndexes } from '../../spaces/wayfinding/floor-indexes.js';
import { restroomBlades } from '../../spaces/wayfinding/restroom-blades.js';

export function* buildFloorPhases(floor, { streaming = false } = {}) {
  const group = new THREE.Group();
  group.name = `${floor.id}F floor model`;
  const still = new THREE.Group();
  const moving = new THREE.Group();
  const overhead = new THREE.Group();
  group.add(still, moving, overhead);
  const decks = walkDecks(still, floor);
  const collision = new CollisionMap([...floor.slab, ...decks]);
  addCourtyardObstacles(floor, collision);
  yield group;
  for (const canopy of floor.exteriorCanopies ?? []) for (const column of canopy.columns) collision.add(column);
  buildFloorSlabs(still, floor);
  buildTerraceRoofs(overhead, floor);
  buildRoomFloorFinishes(still, floor);
  const { lights, taskPanels } = yield* buildFloorCeilings(overhead, floor, streaming);
  yield group;
  const recesses = [...footSwitchRecesses(floor), ...clinicalRecesses(floor), ...lobbyWindowRecesses(floor),
    ...buildFireCabinetRecesses(still, floor), ...buildTriageCallDisplayRecess(still, floor)];
  yield* walls(still, floor, collision, recesses, streaming);
  buildColonnade(still, floor, collision);
  yield group;
  yield* glazing(still, floor, collision, streaming);
  buildWindowSurrounds(still, floor);
  buildClinicalShell(still, floor, collision);
  const signs = wayfinding(still, floor, decks);
  const { live: liveDoors, controls: doorControls } = yield* doors(still, moving, floor, collision, signs, recesses, streaming);
  yield group;
  const tasks = [];
  const exhibits = yield* furnish(still, floor, collision, signs, { taskPanels,
    defer: streaming ? (name, bounds, build) => tasks.push({ name, bounds, build, order: tasks.length }) : null });
  if (streaming) yield group;
  yield* floorWayfinding(still, floor, collision, streaming);
  floorIndexes(still, floor);
  restroomBlades(still, floor);
  yield group;
  yield* batchPhases(still, streaming);
  yield* batchPhases(overhead, streaming);
  group.position.y = floor.y;
  return { group, overhead, collision, doors: liveDoors, doorControls, lights, exhibits, floor, tasks, decks,
    ...(streaming ? { detailGroups: new Set() } : {}) };
}

export function buildFloor(floor, options) {
  const phases = buildFloorPhases(floor, options);
  let step;
  do { step = phases.next(); } while (!step.done);
  return step.value;
}

import * as THREE from 'three';
import { prism, surface } from '../../render/geometry/mesh-primitives.js';
import { batch } from '../../render/geometry/batch.js';
import { reusableModel } from '../../render/resources.js';
import { MAT } from '../../render/materials/palette.js';
import { STOREY } from '../../data/floor-levels.js';
import { transportDoor } from '../openings/transport-door.js';
import { buildCeilingZone, buildCeilingInfill } from '../ceilings/assemble.js';
import { ceilingFittings } from '../ceilings/layout.js';
import { buildFireCabinetRecesses, furnishFireCabinets } from '../finishes/fire-cabinets.js';
import { walls } from '../structure/walls.js';
import { glazing } from '../openings/glazing.js';
import { rectangle, span } from '../../scene/spatial/polygons.js';
import { floorIndexes } from '../../spaces/wayfinding/floor-indexes.js';
import { buildStairCeilingJunctions } from './stair-ceiling-junctions.js';
import { stairSkirtingLevel } from './stair-skirting.js';

function componentShell(area, ceiling, id) {
  const stairFinishFloor = area.stair ? stairSkirtingLevel(area.stair, id) : 4;
  return reusableModel(`transport-shell:${area.id}:${ceiling}:${stairFinishFloor}`, () => {
    const group = new THREE.Group();
    const boundary = [[-100, -100], [100, -100], [100, 100], [-100, 100]];
    const floor = { id: 4, stairFinishFloor, ceiling, access: { areas: [area] }, slab: [[boundary]], facade: [boundary], court: [],
      walls: area.walls, columns: area.columns, doors: area.doors, windows: area.windows };
    const recesses = buildFireCabinetRecesses(group, floor);
    // Use the low-floor wall/column finish assembler as well as its geometry.
    walls(group, floor, { add() {} }, recesses, false).next();
    glazing(group, floor, { add() {} }).next();
    for (const polygon of area.surface) surface(group, polygon, .004, MAT.terrazzo, 2.65);
    furnishFireCabinets({ group, defer: (name, bounds, build) => build({ group }) }, floor);
    batch(group);
    // Outer floor batching must preserve the geometry shared by all copies.
    group.traverse(mesh => { if (mesh.isMesh) mesh.userData.keepSeparate = true; });
    return group;
  });
}

function componentCeiling(area, ceiling) {
  return reusableModel(`transport-ceiling:${area.id}:${ceiling}`, () => {
    const group = new THREE.Group();
    buildCeilingInfill(group, area.infill, ceiling);
    for (const zone of area.ceilings) buildCeilingZone(group, zone, ceiling, MAT.ceiling);
    buildStairCeilingJunctions(group, { id: 3, ceiling, walls: area.walls, columns: area.columns },
      [...area.infill, ...area.ceilings.flatMap(zone => zone.polygons)]);
    batch(group);
    group.traverse(mesh => { if (mesh.isMesh) mesh.userData.keepSeparate = true; });
    return group;
  });
}

export function buildTransportLobbies(world) {
  const { access, ceiling, id } = world.floor;
  const group = new THREE.Group(); group.name = '共用楼梯间与电梯厅';
  world.group.add(group);
  for (const area of access.areas) {
    const room = componentShell(area, ceiling, id);
    room.name = `${area.name} · 共用三层样式`;
    room.userData.transportArea = { id: area.id, floor: id, templateFloor: 3 };
    // Only content/identity varies per floor; physical cabinets share meshes.
    room.traverse(object => {
      if (object.userData.fireSafety) {
        const source = object.userData.fireSafety;
        object.userData.fireSafety = { ...source, id: source.template.replace('F3-', `F${id}-`) };
      }
    });
    group.add(room);
    for (const window of area.windows) {
      const edge = span(window.a, window.b);
      world.collision.add([rectangle(edge.x, edge.z, edge.length, window.depth, edge.yaw)]);
    }
    world.overhead.add(componentCeiling(area, ceiling));
    for (const zone of area.ceilings) for (const fitting of ceilingFittings(zone))
      if (['panel', 'downlight'].includes(fitting.kind)) world.lights.push([fitting.x, ceiling - .16, fitting.z]);
    if (area.id === 'LT3') {
      for (const polygon of area.surface) prism(group, polygon, -.29, -.001, MAT.concrete);
      const [x, z, X, Z] = area.bounds;
      prism(world.overhead, [[[x, z], [X, z], [X, Z], [x, Z]]], STOREY - .29, STOREY, MAT.concrete);
    }
  }
  for (const polygon of access.seals) prism(group, polygon, 0, ceiling + .09, MAT.wall);
  for (const door of access.doors) transportDoor(group, world, door);
  floorIndexes(group, world.floor);
  return group;
}

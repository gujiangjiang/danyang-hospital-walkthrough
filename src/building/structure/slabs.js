import { MAT } from '../../render/materials/palette.js';
import { finish } from '../../render/materials/finishes.js';
import { surface } from '../../render/geometry/mesh-primitives.js';
import { STOREY } from '../../data/floor-levels.js';
import { sides } from './wall-faces.js';

function buildSlabs(group, polygons, top, material, scale) {
  for (const polygon of polygons) {
    surface(group, polygon, top, material, scale);
    sides(group, polygon, top - .29, top, finish.cladding);
    surface(group, polygon, top - .29, finish.cladding, 2, true);
  }
}

export function buildFloorSlabs(group, floor) {
  buildSlabs(group, floor.structureSlab ?? floor.slab, 0, MAT.terrazzo, 2.65);
}

export function buildTerraceRoofs(group, floor) {
  buildSlabs(group, floor.terraceRoofs ?? [], STOREY, MAT.concrete, 2);
}

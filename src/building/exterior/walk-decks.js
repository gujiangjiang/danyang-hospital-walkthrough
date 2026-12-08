import { MAT } from '../../render/materials/palette.js';
import { finish } from '../../render/materials/finishes.js';
import { surface, verticalFace } from '../../render/geometry/mesh-primitives.js';
import { rectangle } from '../../scene/spatial/polygons.js';
import { COURT_BENCHES, COURT_PLANTERS, outdoorEdges, outdoorSurfaces, surfaceHeight } from '../../scene/spatial/outdoor-surfaces.js';

export function walkDecks(group, floor) {
  const decks = [];
  const outdoors = outdoorSurfaces(floor);
  for (const deck of outdoors) {
    if (deck.ground) { decks.push(deck.polygon); continue; }
    const paving = deck.grade || deck.paving;
    const mesh = surface(group, deck.polygon, deck.y, paving ? MAT.paving : MAT.concrete, deck.paving ? 2.3 : 1.5);
    if (deck.grade) {
      const positions = mesh.geometry.getAttribute('position');
      for (let i = 0; i < positions.count; i++)
        positions.setY(i, surfaceHeight(deck, positions.getX(i), positions.getZ(i)));
      mesh.geometry.computeVertexNormals();
    }
    const bottom = paving
      ? Math.min(-.31, ...deck.polygon.flat().map(([x, z]) => surfaceHeight(deck, x, z) - .12)) : -.91;
    for (const { a, b, neighbour } of outdoorEdges(deck, outdoors)) {
      const ha = surfaceHeight(deck, ...a), hb = surfaceHeight(deck, ...b);
      const la = neighbour ? Math.max(bottom, surfaceHeight(neighbour, ...a)) : bottom;
      const lb = neighbour ? Math.max(bottom, surfaceHeight(neighbour, ...b)) : bottom;
      if (ha - la <= 1e-6 && hb - lb <= 1e-6) continue;
      verticalFace(group, paving ? finish.cladding : MAT.concrete, a, b, la, lb, ha, hb);
    }
    decks.push(deck.polygon);
  }
  for (const access of floor.exteriorAccess ?? []) for (const step of access.steps) {
    const ring = step.polygon[0], xs = ring.map(p => p[0]), zs = ring.map(p => p[1]);
    surface(group, [rectangle((Math.min(...xs) + Math.max(...xs)) / 2,
      Math.min(...zs) + .035, Math.max(...xs) - Math.min(...xs) - .08, .025)], step.y + .002, finish.frame);
  }
  return decks;
}

export function addCourtyardObstacles(floor, collision) {
  if (floor.id !== 1) return;
  for (const [x, z, w, d] of COURT_PLANTERS) collision.add([rectangle(x, z, w, d)]);
  for (const z of COURT_BENCHES) collision.add([rectangle(11.1, z, .45, 1.31)]);
}

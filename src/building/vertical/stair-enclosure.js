import stairwells from '../../data/config/stairs.json';
import { facadeSegments, polygonEdges } from '../../scene/spatial/polygons.js';

const footprints = stairwells.flatMap(({ id, enclosures }) => enclosures.map(ring => ({ id, polygon: [ring] })));

export const HALF_LANDING_THICKNESS = .22;

export function stairEnclosure(stair, floorId) {
  return stair.enclosures[Math.max(0, Math.min(floorId - 1, 2))];
}

export function halfLandingRing(stair, enclosure) {
  return [[stair.end, enclosure[0][1]], ...enclosure.slice(1, -1), [stair.end, enclosure.at(-1)[1]]];
}

// CAD walls/columns can sit outside the nominal walkable shaft by their
// thickness (LT3's west doorway is 299 mm away). Classify the face looking
// toward the shaft, splitting long edges at its limits. Opposite room and
// exterior faces retain their own finish.
export function stairFaces(a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
  // Classification must preserve the short CAD faces too: a millimetre-wide
  // strip can still seal a storey-high wall/column or wall/opening junction.
  if (length < 1e-6) return [];
  const nx = -dz / length, nz = dx / length, reach = .39;
  let faces = [{ a, b }];
  for (const { id, polygon } of footprints) faces = faces.flatMap(face => {
    if (face.stair) return [face];
    const shift = ([x, z], direction) => [x + nx * reach * direction, z + nz * reach * direction];
    return facadeSegments(shift(face.a, 1), shift(face.b, 1), polygon).map(part => ({
      a: shift(part.a, -1), b: shift(part.b, -1), ...(part.outside ? {} : { stair: id }),
    }));
  });
  return faces;
}

export const bordersStair = polygon => polygonEdges(polygon)
  .some(([a, b]) => stairFaces(a, b).some(face => face.stair));

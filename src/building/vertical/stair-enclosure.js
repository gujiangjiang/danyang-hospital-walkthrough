import stairwells from '../../data/config/stairs.json';
import ward from '../../data/generated/ward-structure.json';
import { STOREY } from '../../data/floor-levels.js';
import { facadeSegments, polygonEdges } from '../../scene/spatial/polygons.js';

const footprints = stairwells.flatMap(({ id, enclosures }) => enclosures.map(ring => ({ id, polygon: [ring] })));
const landingEnds = new Map(stairwells.map(({ id, start }) => [id, start]));

export const HALF_LANDING_THICKNESS = .22;
export const STAIR_STEPS = 14;
export const STAIR_RISE = STOREY / 2 / STAIR_STEPS;

export const stairTopFloor = stair => ward.towerStairs.includes(stair.id) ? 16 : 4;

export function stairEnclosure(stair, floorId) {
  return stair.enclosures[Math.max(0, Math.min(floorId - 1, 2))];
}

export function halfLandingRing(stair, enclosure) {
  return [[stair.end, enclosure[0][1]], ...enclosure.slice(1, -1), [stair.end, enclosure.at(-1)[1]]];
}

export function flightEdges(stair, lane, enclosure) {
  // 建筑14–16: render the outer tread/soffit to the CAD inner wall, with
  // 8 mm embedded for rounded extraction coordinates. The narrower lane
  // remains the navigation clearance; the inner edge and handrail stay put.
  return lane === 'north' ? [enclosure[0][1] - .008, stair.north[1]]
    : [stair.south[0], enclosure.at(-1)[1] + .008];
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
  // The west approach has a floor at each storey and uses the wall's
  // normal baseboard. The flight and half landing use their own profile.
  return faces.flatMap(face => {
    if (!face.stair) return [face];
    const start = landingEnds.get(face.stair), dx = face.b[0] - face.a[0];
    const t = (start - face.a[0]) / dx;
    const cuts = Math.abs(dx) > 1e-8 && t > 0 && t < 1 ? [0, t, 1] : [0, 1];
    const at = t => face.a.map((v, axis) => v + (face.b[axis] - v) * t);
    return cuts.slice(0, -1).map((t, i) => ({ ...face, a: at(t), b: at(cuts[i + 1]),
      stairLanding: (at(t)[0] + at(cuts[i + 1])[0]) / 2 <= start }));
  });
}

export const bordersStair = polygon => polygonEdges(polygon)
  .some(([a, b]) => stairFaces(a, b).some(face => face.stair));

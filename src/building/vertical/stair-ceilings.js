import { STOREY, floorElevation } from '../../data/floor-levels.js';
import { ceilingSurface } from '../../render/geometry/ceiling-surface.js';
import { MAT } from '../../render/materials/palette.js';
import { buildCeilingTray } from '../ceilings/assemble.js';
import { halfLandingRing, stairEnclosure, HALF_LANDING_THICKNESS } from './stair-enclosure.js';
import { LANDING_CEILING_DROP, SLAB_THICKNESS } from './stair-ceiling-junctions.js';

const HALF = STOREY / 2;

function finishLanding(group, ring, underside, x, z, targetY, lights) {
  const y = underside - LANDING_CEILING_DROP;
  const fixtures = [];
  if (targetY !== null) {
    lights.push({ x, y: y - .16, z, targetY });
    fixtures.push(['panel', x, z, .60, 1.20]);
  }
  buildCeilingTray(group, [ring], y, underside, MAT.ceiling, fixtures, [x - .30, z - .60, .60]);
}

export function buildStairCeilings(group, stair, topFloor) {
  const lights = [], first = stair.firstFloor ?? 0;
  for (let floor = first; floor <= topFloor; floor++) {
    const enclosure = stairEnclosure(stair, floor);
    const [x, north] = enclosure[0], south = enclosure.at(-1)[1];
    const z = (north + south) / 2, west = (x + stair.start) / 2, east = stair.end + .57;
    const base = floorElevation(floor);
    const slabSoffit = base + STOREY - SLAB_THICKNESS;
    const atRoof = floor === topFloor;
    const main = [[x, north], [stair.start, north], [stair.start, south], [x, south]];
    finishLanding(group, main, slabSoffit, west, z, base, lights);
    const half = halfLandingRing(stair, enclosure);
    const halfSoffit = atRoof ? slabSoffit : base + HALF - HALF_LANDING_THICKNESS;
    finishLanding(group, half, halfSoffit, east, z, floor > first ? base - HALF : null, lights);
    if (atRoof) {
      // The roof above the flights has a painted soffit between the two dropped landing ceilings.
      const shaft = [[stair.start, north], [stair.end, north], [stair.end, south], [stair.start, south]];
      ceilingSurface(group, [shaft], slabSoffit - .012, MAT.wall);
    }
  }
  return lights;
}

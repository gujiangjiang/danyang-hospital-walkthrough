import * as THREE from 'three';
import { STOREY, floorElevation } from '../../data/floor-levels.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { finish } from '../../render/materials/finishes.js';
import { MAT } from '../../render/materials/palette.js';
import { buildCeilingTray } from '../ceilings/assemble.js';
import { halfLandingRing, stairEnclosure, HALF_LANDING_THICKNESS } from './stair-enclosure.js';

const HALF = STOREY / 2;
const SLAB_THICKNESS = .29;

function finishLanding(group, ring, underside, x, z, mounts, lights) {
  const y = underside - .14;
  const fixtures = mounts.map(([at, landing]) => {
    lights.push({ x: at, y: y - .16, z, targetY: landing });
    return ['panel', at, z, .60, 1.20];
  });
  buildCeilingTray(group, [ring], y, underside, MAT.ceiling, fixtures, [x - .30, z - .60, .60]);
}

function lightFlight(group, stair, lane, base, first, lights) {
  const ascending = stair.ascending === lane;
  const midY = base + HALF * (ascending ? .5 : 1.5);
  const x = (stair.start + stair.end) / 2, z = (stair[lane][0] + stair[lane][1]) / 2;
  const y = midY - HALF_LANDING_THICKNESS;
  const housing = new THREE.Group();
  housing.position.set(x, y, z);
  housing.rotation.z = Math.atan2(ascending ? HALF : -HALF, stair.end - stair.start);
  block(housing, finish.fixture, 0, -.020, 0, .94, .040, .128);
  block(housing, MAT.lightPanel, 0, -.040, 0, .89, .016, .106);
  group.add(housing);
  lights.push({ x, y: y - .048 / Math.cos(housing.rotation.z) - .16, z,
    targetY: first ? base : midY - STOREY, flight: true });
}

export function buildStairCeilings(group, stair, topFloor) {
  const lights = [], first = stair.firstFloor ?? 0;
  for (let floor = first; floor < topFloor; floor++) {
    const enclosure = stairEnclosure(stair, floor);
    const [x, north] = enclosure[0], south = enclosure.at(-1)[1];
    const z = (north + south) / 2, west = (x + stair.start) / 2, east = stair.end + .57;
    const base = floorElevation(floor);
    const main = [[x, north], [stair.start, north], [stair.start, south], [x, south]];
    finishLanding(group, main, base + STOREY - SLAB_THICKNESS, west, z, [[west, base]], lights);
    // Only line the concrete soffits. Spanning the stair void at a uniform
    // floor-ceiling height would cut through the upper part of each flight.
    const half = halfLandingRing(stair, enclosure);
    const mounts = floor > first ? [[east, base - HALF]] : [];
    finishLanding(group, half, base + HALF - HALF_LANDING_THICKNESS, east, z, mounts, lights);
    // Each strip follows the slope of the flight immediately above the
    // observer. LT3 has a solid 1F floor under its first return flight.
    for (const lane of ['north', 'south']) {
      if (floor > first || first > 0 && lane !== stair.ascending)
        lightFlight(group, stair, lane, base, floor === first, lights);
    }
  }
  const roof = stairEnclosure(stair, topFloor);
  const west = (roof[0][0] + stair.start) / 2, z = (roof[0][1] + roof.at(-1)[1]) / 2;
  const east = west + Math.round((stair.end + .57 - west) / .60) * .60;
  const top = floorElevation(topFloor);
  finishLanding(group, roof, top + STOREY - SLAB_THICKNESS, west, z, [[west, top], [east, top - HALF]], lights);
  return lights;
}

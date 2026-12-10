import { MathUtils, Vector3 } from 'three';
import stairs from '../../data/config/stairs.json';
import { STOREY } from '../../data/floor-levels.js';
import { SKIRTING_HEIGHT } from '../../data/finish-dimensions.js';
import { STAIR_RISE, STAIR_STEPS, stairTopFloor } from './stair-enclosure.js';

const HALF = STOREY / 2;
export const STAIR_SKIRTING_HEIGHT = SKIRTING_HEIGHT;
const DEPTH = .003;
const stairsById = new Map(stairs.map(stair => [stair.id, stair]));
const profiles = new Map();

export function stairSkirtingLevel(id, floor) {
  const stair = stairsById.get(id);
  return !stair || floor >= stairTopFloor(stair) ? floor : Math.min(floor, (stair.firstFloor ?? 0) + 1);
}

function flightProfile(stair, towardEast, landingY) {
  const origin = towardEast ? stair.start : stair.end;
  const run = (stair.end - stair.start) / STAIR_STEPS * (towardEast ? 1 : -1);
  const grade = STAIR_RISE / run;
  const parts = [];
  // One tread-length on the lower landing blends the level baseboard into
  // the pitch. The last tread is level with the upper landing.
  for (let step = -1; step < STAIR_STEPS; step++) {
    const a = origin + step * run, b = origin + (step + 1) * run;
    const bottom = landingY + (step + 1) * STAIR_RISE;
    parts.push({ left: Math.min(a, b), right: Math.max(a, b), bottom, origin: a,
      height: bottom + STAIR_SKIRTING_HEIGHT, grade: step === STAIR_STEPS - 1 ? 0 : grade });
  }
  return parts;
}

function levelProfile(stair, level) {
  const ascending = [], returning = [];
  const first = stair.firstFloor ?? 0;
  const top = stairTopFloor(stair);
  if (level < first || level > top) return [ascending, returning];
  const flat = (left, bottom) => ({ left, right: Infinity, bottom, origin: left,
    height: bottom + STAIR_SKIRTING_HEIGHT, grade: 0 });
  if (level < top) {
    ascending.push(...flightProfile(stair, true, 0), flat(stair.end, HALF));
    const tread = (stair.end - stair.start) / STAIR_STEPS;
    returning.push(...flightProfile(stair, false, HALF), flat(stair.end + tread, HALF));
  }
  // The strip at the head of the flight continues onto the upper floor's wall.
  if (level > first) returning.unshift(...flightProfile(stair, false, -HALF).slice(-2));
  // Only the lowest slab fills the shaft under both flights and the turn.
  if (level === first) {
    const ground = flat(stair.start, 0);
    ascending.unshift(ground);
    returning.unshift(ground);
  }
  return stair.ascending === 'north' ? [ascending, returning] : [returning, ascending];
}

// Split the rendered wall panel itself. This keeps column corners and window
// returns on the existing planes, with no overlapping paint and trim faces.
export function* stairSkirtingBands(face, low, high, floor) {
  const { stair: id, a, b } = face;
  const stair = stairsById.get(id), level = stairSkirtingLevel(id, floor);
  const key = `${id}:${level}`;
  if (!profiles.has(key)) profiles.set(key, levelProfile(stair, level));
  const [north, south] = profiles.get(key);
  const divide = (stair.north[1] + stair.south[0]) / 2;
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const at = t => [a[0] + dx * t, a[1] + dz * t];
  const heightAt = (part, x) => part.height + part.grade * (x - part.origin);
  const minX = Math.min(a[0], b[0]), maxX = Math.max(a[0], b[0]);
  const relevant = parts => parts.filter(part => part.left <= maxX && part.right >= minX && part.bottom < high
    && Math.max(heightAt(part, Math.max(minX, part.left)), heightAt(part, Math.min(maxX, part.right))) > low);
  const northParts = Math.min(a[1], b[1]) <= divide ? relevant(north) : [];
  const southParts = Math.max(a[1], b[1]) >= divide ? relevant(south) : [];
  if (!northParts.length && !southParts.length) {
    yield { a, b, lowA: low, lowB: low, highA: high, highB: high };
    return;
  }
  const cuts = [0, 1];
  const cut = t => { if (t > 1e-7 && t < 1 - 1e-7) cuts.push(t); };
  if (dz) cut((divide - a[1]) / dz);
  if (dx) for (const part of [...northParts, ...southParts]) {
    cut((part.left - a[0]) / dx);
    cut((part.right - a[0]) / dx);
    if (!part.grade) continue;
    for (const y of [low, high]) {
      const x = part.origin + (y - part.height) / part.grade;
      if (x > part.left && x < part.right) cut((x - a[0]) / dx);
    }
  }
  cuts.sort((a, b) => a - b);
  for (let i = 1; i < cuts.length; i++) {
    const start = cuts[i - 1], end = cuts[i];
    if (end - start < 1e-7) continue;
    const a = at(start), b = at(end), [x, z] = at((start + end) / 2);
    let belowA = low, belowB = low;
    for (const part of (z < divide ? northParts : southParts)) {
      if (x < part.left || x >= part.right) continue;
      const bottom = Math.max(low, part.bottom);
      const topA = MathUtils.clamp(heightAt(part, a[0]), bottom, high);
      const topB = MathUtils.clamp(heightAt(part, b[0]), bottom, high);
      if (Math.max(topA, topB) <= bottom + 1e-7) continue;
      yield { a, b, lowA: belowA, lowB: belowB, highA: bottom, highB: bottom };
      yield { a, b, lowA: bottom, lowB: bottom, highA: topA, highB: topB, skirting: true };
      belowA = topA;
      belowB = topB;
    }
    yield { a, b, lowA: belowA, lowB: belowB, highA: high, highB: high };
  }
}

export function appendStairSkirting(bin, corners, normal) {
  // A thin applied finish stays in front of the wall and any flush slab
  // fascia. Close its exposed edges without moving the CAD wall or slab.
  const offset = new Vector3(...normal).multiplyScalar(DEPTH);
  const [a, b, c, d] = corners.map(point => new Vector3(...point));
  const [A, B, C, D] = [a, b, c, d].map(point => point.clone().add(offset));
  function quad(a, b, c, d, outward) {
    const n = outward ?? b.clone().sub(a).cross(d.clone().sub(a)).normalize().toArray();
    if (!n.some(Boolean)) return;
    for (const point of [a, b, c, a, c, d]) {
      bin.positions.push(...point.toArray());
      bin.normals.push(...n);
      bin.uv.push(0, 0);
    }
  }
  quad(A, B, C, D, normal);
  quad(d, D, C, c);
  quad(a, b, B, A);
  quad(a, A, D, d);
  quad(b, c, C, B);
}

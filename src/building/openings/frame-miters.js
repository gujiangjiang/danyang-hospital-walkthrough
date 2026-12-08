import { windowProfile } from './window-assemblies.js';

function frameFaceIntersection(incoming, outgoing, side) {
  const a = incoming.edge, b = outgoing.edge;
  const halfA = side * incoming.frameDepth / 2, halfB = side * outgoing.frameDepth / 2;
  const ax = a.x - a.dz * halfA, az = a.z + a.dx * halfA;
  const bx = b.x - b.dz * halfB, bz = b.z + b.dx * halfB;
  const cross = a.dx * b.dz - a.dz * b.dx;
  if (Math.abs(cross) < 1e-6) throw new Error('斜拼窗框没有唯一交点');
  const along = ((bx - ax) * b.dz - (bz - az) * b.dx) / cross;
  return [ax + along * a.dx, az + along * a.dz];
}

export function windowFrameMiters(floor) {
  const pairs = new Map(), miters = new Map();
  for (const window of floor.windows) {
    if (!window.frameCorner) continue;
    const { id, end } = window.frameCorner;
    if (!pairs.has(id)) pairs.set(id, {});
    pairs.get(id)[end] = window;
  }
  // Each connected branch uses the same two points, including the join of
  // unequal frame depths. The measured glass and wall opening stay in place.
  for (const { a, b } of pairs.values()) {
    if (!a || !b) continue;
    const incoming = windowProfile(floor, b), outgoing = windowProfile(floor, a);
    const joint = [-1, 1].map(side => frameFaceIntersection(incoming, outgoing, side));
    miters.set(b, { end: joint });
    miters.set(a, { start: joint });
  }
  return miters;
}

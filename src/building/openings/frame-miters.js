import { windowProfile } from './window-assemblies.js';

function faceIntersection(a, b, depthA, depthB, side) {
  const ax = a.x - a.dz * side * depthA / 2, az = a.z + a.dx * side * depthA / 2;
  const bx = b.x - b.dz * side * depthB / 2, bz = b.z + b.dx * side * depthB / 2;
  const cross = a.dx * b.dz - a.dz * b.dx;
  if (Math.abs(cross) < 1e-6) throw new Error('斜拼窗框没有唯一交点');
  const along = ((bx - ax) * b.dz - (bz - az) * b.dx) / cross;
  return [ax + along * a.dx, az + along * a.dz];
}

export function windowFrameMiters(floor) {
  const pairs = new Map(), miters = new Map();
  for (const window of floor.windows) for (const [end, id] of Object.entries(window.frameCorners ?? {})) {
    if (!pairs.has(id)) pairs.set(id, {});
    pairs.get(id)[end] = window;
  }
  const setJoint = (window, end, frame, lining) => {
    if (!miters.has(window)) miters.set(window, { frame: {}, lining: {} });
    const joint = miters.get(window);
    joint.frame[end] = frame;
    joint.lining[end] = lining;
  };
  // Meet on the same cut across both the inner metal profiles and the wider
  // finished wall below/above the glass. Either branch can have a second join.
  for (const { a, b } of pairs.values()) {
    if (!a || !b) continue;
    const incoming = windowProfile(floor, b), outgoing = windowProfile(floor, a);
    const frame = [-1, 1].map(side => faceIntersection(incoming.edge, outgoing.edge,
      incoming.frameDepth, outgoing.frameDepth, side));
    const lining = [-1, 1].map(side => faceIntersection(incoming.body, outgoing.body, incoming.depth, outgoing.depth, side));
    setJoint(b, 'end', frame, lining);
    setJoint(a, 'start', frame, lining);
  }
  return miters;
}

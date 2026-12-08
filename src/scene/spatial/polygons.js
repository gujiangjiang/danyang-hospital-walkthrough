import * as THREE from 'three';

export function span(a, b) {
  const x = (a[0] + b[0]) / 2;
  const z = (a[1] + b[1]) / 2;
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const length = Math.hypot(dx, dz);
  return { x, z, length, yaw: -Math.atan2(dz, dx), dx: dx / length, dz: dz / length };
}

export function rectangle(x, z, w, d, angle = 0) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]
    .map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]);
}

export function contains(ring, x, z) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i];
    const [c, d] = ring[j];
    if ((b > z) !== (d > z) && x < (c - a) * (z - b) / (d - b) + a) hit = !hit;
  }
  return hit;
}

export function inPolygon(polygon, x, z) {
  return contains(polygon[0], x, z) && !polygon.slice(1).some(ring => contains(ring, x, z));
}

export function distanceToSegmentSq(x, z, a, b) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const t = THREE.MathUtils.clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return (x - a[0] - t * dx) ** 2 + (z - a[1] - t * dz) ** 2;
}

export function boundaryDistanceSq(polygon, x, z) {
  let best = Infinity;
  for (const ring of polygon) {
    for (let i = 0; i < ring.length; i++) {
      best = Math.min(best, distanceToSegmentSq(x, z, ring[i], ring[(i + 1) % ring.length]));
    }
  }
  return best;
}

// With the solid on the right, the edge's left normal faces the room.
export function polygonEdges(polygon) {
  return polygon.flatMap((ring, hole) => {
    const area = ring.reduce((sum, a, i) => {
      const b = ring[(i + 1) % ring.length];
      return sum + a[0] * b[1] - a[1] * b[0];
    }, 0);
    const loop = (area > 0) !== Boolean(hole) ? [...ring].reverse() : ring;
    return loop.map((a, i) => [a, loop[(i + 1) % loop.length]]);
  });
}

export function wallContinuity(walls, { tolerance = .006 } = {}) {
  const faces = walls.flatMap(polygonEdges).map(([a, b]) => ({ a, ...span(a, b) }))
    .filter(edge => edge.length >= .03);
  return (a, b) => {
    const edge = span(a, b);
    // Allow for the extract's 6 mm wall-face grid and small corner joints.
    // A wall must continue past a column end, on the same room-facing plane.
    return faces.some(wall => {
      const alignment = edge.dx * wall.dx + edge.dz * wall.dz;
      if (alignment < .9995) return false;
      const x = a[0] - wall.a[0], z = a[1] - wall.a[1];
      const start = x * wall.dx + z * wall.dz;
      const end = start + edge.length * alignment;
      return (start >= .03 && start <= wall.length + .012 && Math.abs(x * wall.dz - z * wall.dx) <= tolerance)
        || (end >= -.012 && end <= wall.length - .03
          && Math.abs((b[0] - wall.a[0]) * wall.dz - (b[1] - wall.a[1]) * wall.dx) <= tolerance);
    });
  };
}

// Split a clockwise boundary edge where its outward sample crosses the
// building envelope. Returns on a facade column can be partly indoors.
export function facadeSegments(a, b, envelope) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const length = Math.hypot(dx, dz);
  // CAD wall cutouts retain 1–2 mm edges where rounded wall vertices meet
  // measured columns and opening heads. They still cover real surface area;
  // dropping them opens full-height slits visible to individual MSAA samples.
  if (length < 1e-6) return [];
  const nx = -dz / length, nz = dx / length;
  const x = a[0] + nx * .01, z = a[1] + nz * .01;
  const cuts = [0, 1];
  for (const ring of envelope) for (let i = 0; i < ring.length; i++) {
    const c = ring[i], d = ring[(i + 1) % ring.length];
    const ex = d[0] - c[0], ez = d[1] - c[1];
    const cross = dx * ez - dz * ex;
    if (Math.abs(cross) < 1e-10) continue;
    const t = ((c[0] - x) * ez - (c[1] - z) * ex) / cross;
    const u = ((c[0] - x) * dz - (c[1] - z) * dx) / cross;
    if (t > 1e-7 && t < 1 - 1e-7 && u >= 0 && u <= 1) cuts.push(t);
  }
  cuts.sort((l, r) => l - r);
  return cuts.slice(0, -1).flatMap((t, i) => {
    const end = cuts[i + 1];
    if ((end - t) * length < 1e-6) return [];
    const mid = (t + end) / 2;
    return [{ a: [a[0] + dx * t, a[1] + dz * t],
      b: [a[0] + dx * end, a[1] + dz * end],
      outside: !inPolygon(envelope, x + dx * mid, z + dz * mid) }];
  });
}

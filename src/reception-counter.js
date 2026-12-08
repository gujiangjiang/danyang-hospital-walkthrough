import * as THREE from 'three';
import { prism } from './geometry.js';

// Match the nurse stations' eased height transition, with level service areas
// at both ends. The narrow slices keep the real cap and fascia on that curve.
export function counterHeightProfile(start, end, rising = false) {
  const low = .75, high = .96;
  const at = x => THREE.MathUtils.lerp(rising ? low : high, rising ? high : low,
    THREE.MathUtils.smoothstep(x, start, end));
  return { low, high, start, end, at,
    cuts: Array.from({ length: 25 }, (_, i) => THREE.MathUtils.lerp(start, end, i / 24)) };
}

export function clipCounterOutline(outline, min, max) {
  let ring = outline;
  for (const [edge, sign] of [[min, 1], [max, -1]]) {
    if (!Number.isFinite(edge)) continue;
    const clipped = [];
    for (let i = 0; i < ring.length; i++) {
      const a = ring.at(i - 1), b = ring[i];
      const aInside = (a[0] - edge) * sign >= 0, bInside = (b[0] - edge) * sign >= 0;
      if (aInside !== bInside) {
        const t = (edge - a[0]) / (b[0] - a[0]);
        clipped.push([edge, THREE.MathUtils.lerp(a[1], b[1], t)]);
      }
      if (bInside) clipped.push(b);
    }
    ring = clipped;
  }
  return ring;
}

export function profiledCounterPrism(group, outline, bottomAt, topAt, profile, material) {
  if (outline.length < 3) return;
  const xs = outline.map(([x]) => x), min = Math.min(...xs), max = Math.max(...xs);
  const cuts = [min, ...profile.cuts.filter(x => x > min + 1e-6 && x < max - 1e-6), max];
  for (let i = 1; i < cuts.length; i++) {
    const ring = clipCounterOutline(outline, cuts[i - 1], cuts[i]);
    if (ring.length < 3 || Math.abs(THREE.ShapeUtils.area(ring.map(([x, z]) => new THREE.Vector2(x, z)))) < 1e-8) continue;
    const mesh = prism(group, [ring], 0, 1, material);
    const { position, normal } = mesh.geometry.attributes;
    for (let j = 0; j < position.count; j++) {
      const x = position.getX(j), t = position.getY(j);
      position.setY(j, THREE.MathUtils.lerp(bottomAt(x), topAt(x), t));
      if (Math.abs(normal.getY(j)) < .5) continue;
      const edge = normal.getY(j) > 0 ? topAt : bottomAt;
      const slope = (edge(x + .0001) - edge(x - .0001)) / .0002;
      const y = Math.sign(normal.getY(j)) / Math.hypot(1, slope);
      normal.setXYZ(j, -slope * y, y, 0);
    }
  }
}

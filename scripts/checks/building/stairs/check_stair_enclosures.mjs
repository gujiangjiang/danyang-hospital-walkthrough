import { finish } from '../../../../src/render/materials/finishes.js';

// Sweep the actual CAD perimeter at several heights. The expected wall plane
// comes from plan polygons/openings, independently of the rendered enclosure.
export function checkStairEnclosures(h, THREE, stairs, geometry) {
  const { polygonEdges, rectangle } = geometry;
  const result = { floors: 0, wallRays: 0, columnRays: 0, headerRays: 0, windowRays: 0, openLandingBoundaries: 0 };
  const failures = [];
  const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
  const heights = [.16, .60, 1.3, 2.85, 3.20, 3.48, 3.86, 4.16, 4.32, 4.48];
  h.scene.updateMatrixWorld(true);
  for (const world of h.built) {
    const floor = world.floor;
    const shapes = [
      ...floor.walls.map(poly => ({ kind: 'wall', poly })),
      ...floor.columns.map(poly => ({ kind: 'column', poly })),
      ...['doors', 'windows', 'passages'].flatMap(kind => floor[kind].map(item => {
        const x = (item.a[0] + item.b[0]) / 2, z = (item.a[1] + item.b[1]) / 2;
        const dx = item.b[0] - item.a[0], dz = item.b[1] - item.a[1];
        return { kind, item, poly: [rectangle(x, z, Math.hypot(dx, dz), item.depth || .18, -Math.atan2(dz, dx))] };
      })),
    ].map(shape => ({ ...shape, edges: polygonEdges(shape.poly) }));
    for (const s of stairs) {
      const loop = s.enclosures[floor.id - 1];
      for (let i = 0; i < loop.length; i++) {
        const p = loop[i], q = loop[(i + 1) % loop.length];
        const dx = q[0] - p[0], dz = q[1] - p[1], length = Math.hypot(dx, dz);
        if (length < .01) continue;
        const out = [dz / length, -dx / length], count = Math.ceil(length / .42);
        for (let j = 0; j < count; j++) {
          const t = (j + .5) / count;
          const from = [p[0] + dx * t - out[0] * .42, p[1] + dz * t - out[1] * .42];
          let target = null;
          for (const shape of shapes) for (const [c, e] of shape.edges) {
            const v = [e[0] - c[0], e[1] - c[1]], delta = [c[0] - from[0], c[1] - from[1]];
            const denominator = cross(out, v);
            if (Math.abs(denominator) < 1e-8) continue;
            const distance = cross(delta, v) / denominator, along = cross(delta, out) / denominator;
            if (distance < .01 || distance > 1.05 || along < .001 || along > .999) continue;
            if (!target || distance < target.distance) target = { ...shape, distance };
          }
          if (!target) {
            // LT1's conservative navigation bounds end inside the larger CAD
            // floor landing to the west; that virtual edge is an open approach.
            if (s.id === 'LT1' && out[0] < -.99) { result.openLandingBoundaries++; continue; }
            failures.push({ floor: floor.id, stair: s.id, kind: 'missingCadEnclosure', from }); continue;
          }
          const at = [from[0] + out[0] * target.distance, from[1] + out[1] * target.distance];
          const jamb = shapes.find(({ item }) => {
            if (!item) return false;
            const dx = item.b[0] - item.a[0], dz = item.b[1] - item.a[1], length = Math.hypot(dx, dz);
            const x = at[0] - item.a[0], z = at[1] - item.a[1], along = (x * dx + z * dz) / length;
            return Math.min(Math.abs(along), Math.abs(along - length)) < .07
              && Math.abs(x * dz - z * dx) / length < (item.depth || .18) / 2 + .035;
          });
          for (const y of heights) {
            const { kind, item, distance } = target;
            if (jamb && y < (jamb.item.height ?? jamb.item.high ?? 2.52) + .12) continue;
            if (item && Math.min(...[item.a, item.b].map(p => Math.hypot(
              p[0] - from[0] - out[0] * distance, p[1] - from[1] - out[1] * distance))) < .07) continue;
            const aperture = kind === 'windows' && y > (item.low ?? .86) + .08 && y < (item.high ?? 2.52) - .08;
            if ((kind === 'doors' || kind === 'passages') && y < (item.height ?? 2.3) + .16) continue;
            const hits = new THREE.Raycaster(new THREE.Vector3(from[0], floor.y + y, from[1]),
              // Only the installed enclosure belongs to this sweep. An open
              // moving door leaf can cross the ray before the expected wall.
               new THREE.Vector3(out[0], 0, out[1]), aperture ? 0 : Math.max(0, distance - .012),
               distance + (aperture ? .30 : .075)).intersectObject(world.group.children[0], true);
            const hit = hits.find(hit => aperture ? hit.object.material.transparent
              : !hit.object.material.transparent);
            const near = hit && Math.abs(hit.distance - distance) < (aperture ? .27 : .06);
             const paintedWall = hit && hit.object.material.metalness < .1
               && hit.object.material.color?.getHexString() === 'f3f1ea';
             // An actual stair baseboard sits 3 mm in front of the CAD face.
             // Accept only that measured finish offset, not an opaque gap cover.
             const skirting = hit && hit.object.material === finish.skirting && Math.abs(hit.distance - distance) < .007;
             if (!near || !aperture && !paintedWall && !skirting) failures.push({ floor: floor.id, stair: s.id, kind, y,
              at: [from[0] + out[0] * distance, from[1] + out[1] * distance],
              hit: hit && { distance: hit.distance, color: hit.object.material.color?.getHexString(), metal: hit.object.material.metalness } });
            result[aperture ? 'windowRays' : kind === 'column' ? 'columnRays'
              : ['doors', 'windows', 'passages'].includes(kind) ? 'headerRays' : 'wallRays']++;
          }
        }
      }
    }
    result.floors++;
  }
  if (failures.length) throw new Error('楼梯围护存在空洞或异常饰面：' + JSON.stringify({ total: failures.length, examples: failures.slice(0, 14) }));
  if (result.floors !== 3 || result.headerRays < 50 || result.columnRays < 30 || result.windowRays < 20)
    throw new Error('楼梯围护专项覆盖不足：' + JSON.stringify(result));
  return result;
}

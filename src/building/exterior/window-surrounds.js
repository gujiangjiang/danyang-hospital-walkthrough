import * as THREE from 'three';
import { finish } from '../../render/materials/finishes.js';
import { onSpan } from '../../render/geometry/mesh-primitives.js';
import { inPolygon, span } from '../../scene/spatial/polygons.js';
import { windowProfile } from '../openings/window-assemblies.js';

export function exteriorWindowNormal(floor, window, edge = span(window.a, window.b)) {
  if (!window.outside) return null;
  const facade = floor.facade ?? [floor.slab[0][0], floor.court];
  for (const distance of [window.depth / 2 + .03, .35, .65]) {
    const sides = [-1, 1].map(sign => inPolygon(facade,
      edge.x - edge.dz * distance * sign, edge.z + edge.dx * distance * sign));
    if (sides[0] !== sides[1]) return sides[0] ? 1 : -1;
  }
  return null;
}

// Real stone panels use metre-based UVs, including the small moulding faces.
// A default box UV would stretch one panel across the entire window band.
export function stoneProfileUV(mesh) {
  const geometry = mesh.geometry = mesh.geometry.clone();
  const position = geometry.attributes.position, normal = geometry.attributes.normal, uv = geometry.attributes.uv;
  const point = new THREE.Vector3(), direction = new THREE.Vector3();
  mesh.updateMatrix();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrix);
    direction.fromBufferAttribute(normal, i).transformDirection(mesh.matrix);
    uv.setXY(i, Math.abs(direction.y) > .5 ? point.x : Math.abs(direction.x) > Math.abs(direction.z) ? point.z : point.x,
      Math.abs(direction.y) > .5 ? -point.z : point.y);
  }
}

export function buildWindowSurrounds(parent, floor) {
  if (floor.id < 1 || floor.id > 3) return;
  const segments = [], runs = [];
  for (const window of floor.windows) {
    if (!window.outside || ['cashier', 'pharmacy', 'sampling'].includes(window.type)) continue;
    const { edge, low, high } = windowProfile(floor, window);
    const normal = exteriorWindowNormal(floor, window, edge);
    if (normal == null) continue;
    for (const [kind, level] of [['sill', low], ['head', high]]) {
      if (kind === 'sill' && low < .3) continue;
      const offset = -edge.dz * edge.x + edge.dx * edge.z;
      const start = edge.dx * window.a[0] + edge.dz * window.a[1];
      const end = start + edge.length;
      segments.push({ ...edge, kind, level, offset, start, end, normal, depth: window.depth });
    }
  }
  for (const segment of segments.sort((a, b) => a.start - b.start)) {
    const previous = runs.find(run => run.kind === segment.kind && Math.abs(run.level - segment.level) < .005
      && Math.abs(run.offset - segment.offset) < .01 && run.normal === segment.normal
      && Math.abs(run.dx - segment.dx) + Math.abs(run.dz - segment.dz) < .001
      && segment.start <= run.end + .45 && segment.end >= run.start - .45);
    if (previous) {
      previous.end = Math.max(previous.end, segment.end);
      previous.depth = Math.max(previous.depth, segment.depth);
    } else runs.push({ ...segment });
  }
  const group = new THREE.Group();
  group.name = '急诊部 · 外窗石材窗台与窗檐';
  group.userData.windowSurrounds = runs.length;
  for (const run of runs) {
    const along = (run.start + run.end) / 2;
    const edge = { ...run, x: run.dx * along - run.dz * run.offset,
      z: run.dz * along + run.dx * run.offset, length: run.end - run.start + .16 };
    const sections = run.kind === 'sill'
      ? [[-.17, -.11, .09], [-.11, -.065, .14], [-.065, -.025, .19]]
      : [[0, .045, .12], [.045, .09, .19], [.09, .135, .15]];
    for (const [low, high, projection] of sections) {
      const inner = run.depth / 2 - .012, outer = run.depth / 2 + projection;
      const mesh = onSpan(group, finish.facadeStone, edge, run.level + low, run.level + high,
        outer - inner, (inner + outer) / 2 * run.normal);
      stoneProfileUV(mesh);
    }
  }
  parent.add(group);
}

import * as THREE from 'three';
import { finish } from '../../render/materials/finishes.js';
import { onSpan, pane } from '../../render/geometry/mesh-primitives.js';
import { inPolygon, span } from '../../scene/spatial/polygons.js';
import { windowProfile } from '../openings/window-assemblies.js';
import { STOREY } from '../../data/floor-levels.js';
import { TRIAGE_CURTAIN, isTriageCurtainWindow } from '../../data/triage-curtain-wall.js';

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
  const triage = floor.windows.find(window => isTriageCurtainWindow(floor, window));
  const segments = [], runs = [];
  for (const window of floor.windows) {
    if (window === triage || !window.outside || ['cashier', 'pharmacy', 'sampling'].includes(window.type)) continue;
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
  if (triage) buildTriageWindowBand(parent, floor, triage);
}

function buildTriageWindowBand(parent, floor, window) {
  const group = new THREE.Group();
  group.name = '分诊台背后 · 三层横向分格玻璃幕墙';
  const edge = span(TRIAGE_CURTAIN.a, TRIAGE_CURTAIN.b);
  const normal = exteriorWindowNormal(floor, window, edge);
  if (normal == null) return;
  const { low, high } = windowProfile(floor, window);
  const glassOffset = TRIAGE_CURTAIN.glassOffset * normal;
  const base = (floor.id - 1) * STOREY;
  const bottom = Math.max(0, TRIAGE_CURTAIN.bottom - base);
  const top = Math.min(STOREY, TRIAGE_CURTAIN.top - base);
  const shifted = (along, length) => ({ ...edge, x: edge.x + edge.dx * along,
    z: edge.z + edge.dz * along, length });

  // One glass plane and one horizontal panel pitch across openings and walls.
  // Floor shells clip that plane at their boundary without adding a frame.
  const { panelHeight: pitch, gridOrigin } = TRIAGE_CURTAIN;
  const joints = [TRIAGE_CURTAIN.bottom];
  for (let y = gridOrigin; y < TRIAGE_CURTAIN.top; y += pitch)
    if (y > TRIAGE_CURTAIN.bottom) joints.push(y);
  joints.push(TRIAGE_CURTAIN.top);
  for (let i = 1; i < joints.length; i++) {
    const a = Math.max(bottom, joints[i - 1] - base);
    const b = Math.min(top, joints[i] - base);
    if (b <= a) continue;
    const glass = pane(group, finish.curtainGlass, edge.x - edge.dz * glassOffset, (a + b) / 2,
      edge.z + edge.dx * glassOffset, edge.length, b - a, edge.yaw);
    glass.name = '分诊幕墙 · 横向整幅玻璃';
    glass.userData.architecturalGlass = { kind: 'curtain-wall', glassThickness: .012 };
    glass.userData.keepSeparate = true;
  }
  for (const [a, b] of [[bottom, low], [high, top]]) {
    if (b <= a) continue;
    onSpan(group, finish.curtainBacking, edge, a, b, .008, glassOffset - .015 * normal);
  }
  if (floor.id === 1) {
    // The exterior apron closes below the raised glass; the inner full-height
    // perimeter remains open in front of it. Match the existing facade plane.
    const apron = span(window.a, window.b);
    apron.length += .024;
    onSpan(group, finish.panel, apron, 0, bottom, .060, .078 * normal);
    const stone = onSpan(group, finish.facadeStone, apron, 0, bottom, .012, .115 * normal);
    stoneProfileUV(stone);
  }
  for (const level of joints) {
    const y = level - base;
    if (y < bottom || y > top) continue;
    onSpan(group, finish.frame, edge, y - .009, y + .009, .024, glassOffset);
  }
  for (const side of [-1, 1]) {
    onSpan(group, finish.frame, shifted(side * (edge.length / 2 + .014), .028),
      bottom, top, .024, glassOffset);
    for (const [near, far, projection] of [[.028, .068, .19], [.068, .118, .14], [.118, .168, .09]]) {
      const inside = window.depth / 2 - .012, outside = window.depth / 2 + projection;
      const stone = onSpan(group, finish.facadeStone, shifted(side * (edge.length / 2 + (near + far) / 2), far - near),
        floor.id === 1 ? bottom - .17 : 0, floor.id === 3 ? top + .135 : STOREY,
        outside - inside, (inside + outside) / 2 * normal);
      stoneProfileUV(stone);
    }
  }
  // The long strip has one sill and one head, without intermediate stone caps.
  for (const [kind, y] of [['sill', bottom], ['head', top]]) {
    if (kind === 'sill' ? floor.id !== 1 : floor.id !== 3) continue;
    const sections = kind === 'sill'
      ? [[-.17, -.11, .09], [-.11, -.065, .14], [-.065, -.025, .19]]
      : [[0, .045, .12], [.045, .09, .19], [.09, .135, .15]];
    for (const [a, b, projection] of sections) {
      const inside = window.depth / 2 - .012, outside = window.depth / 2 + projection;
      const stone = onSpan(group, finish.facadeStone, { ...edge, length: edge.length + .056 }, y + a, y + b,
        outside - inside, (inside + outside) / 2 * normal);
      stoneProfileUV(stone);
    }
  }
  parent.add(group);
}

import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { facadeSegments, inPolygon, polygonEdges, span } from '../../scene/spatial/polygons.js';
import { surface, verticalFace } from '../../render/geometry/mesh-primitives.js';
import { finishEquipment } from '../../render/geometry/finish-model.js';
import { windowProfile } from '../openings/window-assemblies.js';
import { roomFinishPolygons } from './room-floor-finishes.js';

const HEIGHT = 2.40;
export const WALL_TILE_DEPTH = .005;

// Mitre the finished faces at the same point, including convex column returns.
function tileCorner(before, after, point) {
  const scale = WALL_TILE_DEPTH / Math.max(.35, 1 + before.dx * after.dx + before.dz * after.dz);
  return [point[0] - (before.dz + after.dz) * scale, point[1] + (before.dx + after.dx) * scale];
}

function tileFace(group, a, b, low, high) {
  const mesh = verticalFace(group, MAT.wallTile, a, b, low, low, high, high);
  if (!mesh) return;
  const edge = span(a, b);
  const uv = mesh.geometry.attributes.uv, offset = a[0] * edge.dx + a[1] * edge.dz;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) + offset);
}

function tileWindow(group, { profile, window }, sign) {
  const { edge, body, depth, low, high, frameDepth } = profile;
  const nx = -edge.dz * sign, nz = edge.dx * sign;
  const face = (body.x - edge.x) * nx + (body.z - edge.z) * nz + depth / 2 + WALL_TILE_DEPTH;
  const frame = frameDepth / 2 - .002;
  if (face - frame < .005) return;
  const end = (side, n, inset = 0) => [edge.x + side * edge.dx * (edge.length / 2 - inset) + nx * n,
    edge.z + side * edge.dz * (edge.length / 2 - inset) + nz * n];
  const sill = low + .004;
  // A projecting column can cut the approach to the sill short of the far
  // jamb. Cover the actual sill all the way to both ends of the window body.
  surface(group, [[end(-1, face), end(1, face), end(1, frame), end(-1, frame)]], sill, MAT.wallTile);
  if (window.type === 'glass') return;
  for (const side of [-1, 1]) {
    if (window.sharedJamb === (side < 0 ? 'a' : 'b')) continue;
    // The original bare return projects 3 mm into the opening. The tile
    // covers that side of the reveal up to the frame without touching glass.
    const front = end(side, face, .005), back = end(side, frame, .005);
    tileFace(group, side * sign < 0 ? front : back, side * sign < 0 ? back : front, sill, high);
  }
}

function roomTiles(root, polygon, masonry, openings, details) {
  // Reverse the room perimeter so the fronts face inwards, including its holes.
  const boundary = polygonEdges(polygon).filter(([a, b]) => Math.hypot(a[0] - b[0], a[1] - b[1]) > 1e-6)
    .map(([b, a]) => ({ a, b, ...span(a, b) }));
  const joins = new Map(boundary.map(edge => [edge.a, edge]));
  const preceding = new Map(boundary.map(edge => [edge.b, edge]));
  for (const edge of boundary) {
    const { a, b, dx, dz, length } = edge;
    const nx = -dz, nz = dx;
    const left = tileCorner(preceding.get(a) ?? edge, edge, a);
    const right = tileCorner(edge, joins.get(b) ?? edge, b);
    const project = ([x, z]) => (x - a[0]) * dx + (z - a[1]) * dz;
    const candidates = openings.flatMap(item => {
      const { centre, depth } = item;
      if (Math.abs(centre.dx * dx + centre.dz * dz) < .998
        || Math.abs((a[0] - centre.x) * nx + (a[1] - centre.z) * nz - depth / 2) > .020) return [];
      const [from, to] = [project(item.a), project(item.b)].sort((l, r) => l - r);
      return to > 0 && from < length ? [{ ...item, from, to }] : [];
    });
    const cuts = [0, ...candidates.flatMap(part => [part.from, part.to]).filter(t => t > 0 && t < length), length]
      .sort((l, r) => l - r);
    const pointAt = t => t <= .0001 ? left : t >= length - .0001 ? right
      : [a[0] + dx * t + nx * WALL_TILE_DEPTH, a[1] + dz * t + nz * WALL_TILE_DEPTH];
    for (let i = 1; i < cuts.length; i++) {
      const start = cuts[i - 1], end = cuts[i], mid = (start + end) / 2;
      if (end - start < .001) continue;
      const opening = candidates.find(part => mid >= part.from && mid <= part.to);
      if (opening && !opening.window) continue;
      if (!opening && !masonry.some(poly => inPolygon(poly, a[0] + dx * mid - nx * .013,
        a[1] + dz * mid - nz * .013))) continue;
      const p = pointAt(start), q = pointAt(end), finished = span(p, q);
      if (finished.dx * dx + finished.dz * dz < .9) continue;
      const add = (bottom, top, window = false) => {
        if (top - bottom < .003) return;
        tileFace(root, p, q, bottom, top);
        details.runs.push({ x: finished.x, z: finished.z, width: finished.length, yaw: finished.yaw, bottom, top });
        details.panels++;
        if (window) details.windowPanels++;
      };
      if (opening) {
        const { low, high } = opening.profile;
        add(0, Math.min(low + .004, HEIGHT), true);
        add(high, HEIGHT, true);
      } else add(0, HEIGHT);
    }
  }
}

function finishWindowReveals(rig, openings, rooms) {
  for (const opening of openings) {
    const { a, b, profile } = opening;
    const { body, depth } = profile;
    const sides = [-1, 1].filter(side => {
      const offset = depth * side / 2;
      const end = t => [body.x + body.dx * t - body.dz * offset, body.z + body.dz * t + body.dx * offset];
      const start = end(-body.length * side / 2), finish = end(body.length * side / 2);
      return rooms.some(poly => facadeSegments(start, finish, poly).some(({ a, b, outside }) =>
        !outside && Math.hypot(b[0] - a[0], b[1] - a[1]) > .012));
    });
    if (!sides.length) continue;
    // A continuous window can span two wet rooms. Give each window side a
    // single sill task so either room can load it without duplicate faces.
    const border = depth / 2 + .15;
    rig.defer('卫浴 · 窗台与窗洞收边', [Math.min(a[0], b[0]) - border, Math.min(a[1], b[1]) - border,
      Math.max(a[0], b[0]) + border, Math.max(a[1], b[1]) + border], rig => {
      const root = new THREE.Group(); root.name = '卫浴 · 窗台与窗洞收边';
      for (const side of sides) tileWindow(root, opening, side);
      rig.group.add(finishEquipment(root));
    });
  }
}

export function furnishBathroomFinishes(rig, floor) {
  const seen = new Set();
  const wetRooms = [];
  const masonry = [...floor.walls, ...floor.columns];
  const windows = floor.windows.map(window => {
    const profile = windowProfile(floor, window);
    return { a: window.a, b: window.b, centre: profile.body, depth: profile.depth, profile, window };
  });
  const openings = [
    ...[...floor.doors, ...(floor.passages ?? [])].map(({ a, b, depth }) => ({ a, b, depth, centre: span(a, b) })),
    ...windows,
  ];
  for (const room of floor.districts) {
    if (!room.poly || seen.has(room.poly) || !['wc', 'wash'].includes(room.kind)
      || room.wardBathroomAnte && !room.anteHasWashbasin) continue;
    seen.add(room.poly);
    const polygons = roomFinishPolygons(floor, room);
    wetRooms.push(...polygons);
    const points = polygons.flatMap(([ring]) => ring), xs = points.map(p => p[0]), zs = points.map(p => p[1]);
    rig.defer(room.name + ' · 墙砖', [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], rig => {
      const root = new THREE.Group(); root.name = room.name + ' · 防水墙砖';
      const details = root.userData.bathroomFinish = {
        name: room.name, poly: room.poly, polygons, floor: floor.id, panels: 0, windowPanels: 0, runs: [],
      };
      for (const polygon of polygons) roomTiles(root, polygon, masonry, openings, details);
      rig.group.add(finishEquipment(root));
    });
  }
  finishWindowReveals(rig, windows, wetRooms);
}

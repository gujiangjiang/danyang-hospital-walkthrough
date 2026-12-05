import * as THREE from 'three';
import { canvasTex } from './materials.js';
import { inPolygon, rectangle, span, surface } from './geometry.js';
import { blocksOpening, footprintsOverlap, openingClearances } from './clearance.js';

// Waypoints stay in public circulation. Local path searches only go 1.35 m
// either side of each corridor segment, avoiding shortcuts through rooms.
export const ROUTES = {
  1: [
    { name: '抢救大厅', color: '#a24736', points: [[17.15, 43.30], [17.15, 37.15], [22.47, 37.15], [22.47, 35.85]] },
    { name: '影像检查 CT / DR', color: '#286f8e', points: [[17.15, 37.65], [7.35, 37.65], [7.35, 7.48], [8.80, 7.48], [8.80, 6.8], [22.05, 6.8], [33.27, 6.8], [33.27, 6.14]] },
    { name: '急诊药房 取药', color: '#27776a', points: [[10.0, 37.65], [10.0, 37.1], [7.92, 37.1], [7.92, 9.55], [7.92, 8.20], [8.181, 7.10]] },
    { name: '住院部 · 电梯', color: '#27776a', points: [[41.9985, 29.45], [44.0, 25.0], [44.0, 16.1], [40.04, 15.1], [40.04, 12.857], [38.76, 12.857]] },
  ],
  2: [
    { name: '急诊检验 · 采样', color: '#286f8e', points: [[9.46, 9.47], [7.35, 9.47], [7.35, 6.8], [24.99, 6.8], [47.0, 6.8], [47.0, 5.95]] },
    { name: '急诊手术', color: '#27776a', points: [[7.35, 9.47], [7.35, 15.7], [7.35, 23.7], [5.251, 23.749]] },
    { name: 'DSA 介入', color: '#286f8e', points: [[7.35, 23.7], [7.35, 34.0], [15.95, 34.0], [15.95, 34.95]] },
  ],
  3: [
    { name: '急诊病房', color: '#27776a', points: [[40.014, 14.82], [40.014, 15.2], [31.5, 15.2], [27.6, 15.2], [27.6, 16.35]] },
    { name: 'EICU 重症监护', color: '#a24736', circulationAnchor: [7.35, 6.8],
      points: [[27.6, 15.2], [22.65, 15.2], [22.65, 6.8], [7.35, 6.8], [7.35, 21.5495], [6.231, 21.5495]] },
  ],
};

const STEP = .22;
const LINE_WIDTH = .09;

function circulationCollision(floor, route, collision) {
  if (!route.circulationAnchor) return collision;
  const corridor = floor.rooms.find(poly => inPolygon(poly, ...route.circulationAnchor));
  if (!corridor) throw new Error(`${floor.id}F ${route.name} 缺少原图公共通道`);
  if (!route.points.every(point => inPolygon(corridor, ...point)))
    throw new Error(`${floor.id}F ${route.name} 途经点不在原图公共通道`);
  return { clear(x, z, radius, doors) {
    if (!collision.clear(x, z, radius, doors) || !inPolygon(corridor, x, z)) return false;
    // Doors may be passable, but treatment rooms are not public circulation.
    // Constrain local searches and smoothing as well as the hand-set waypoints.
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4;
      if (!inPolygon(corridor, x + Math.cos(angle) * radius, z + Math.sin(angle) * radius)) return false;
    }
    return true;
  } };
}

function clearSegment(collision, from, to) {
  const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / .055));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    if (!collision.clear(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, .235, false)) return false;
  }
  return true;
}

function smoothPath(collision, points) {
  const result = [points[0]];
  for (let i = 0; i < points.length - 1;) {
    let next = points.length - 1;
    while (next > i + 1 && !clearSegment(collision, points[i], points[next])) next--;
    if (!clearSegment(collision, points[i], points[next])) return null;
    if (Math.hypot(points[next][0] - points[i][0], points[next][1] - points[i][1]) > 1e-6) result.push(points[next]);
    i = next;
  }
  return result;
}

function pathBetween(collision, from, to) {
  if (clearSegment(collision, from, to)) return [from, to];
  const start = from.map(v => Math.round(v / STEP)), end = to.map(v => Math.round(v / STEP));
  const key = (x, z) => `${x},${z}`;
  const goal = key(...end), first = key(...start);
  const queue = [{ x: start[0], z: start[1], cost: 0, rank: 0 }];
  const cost = new Map([[first, 0]]), parents = new Map();
  const dx = to[0] - from[0], dz = to[1] - from[1], lengthSq = dx * dx + dz * dz;
  for (let search = 0; queue.length && search < 16000; search++) {
    queue.sort((a, b) => b.rank - a.rank);
    const at = queue.pop(), id = key(at.x, at.z);
    if (at.cost !== cost.get(id)) continue;
    if (id === goal) {
      const path = [];
      for (let cursor = id; cursor; cursor = parents.get(cursor)) path.push(cursor.split(',').map(v => Number(v) * STEP));
      return smoothPath(collision, [from, ...path.reverse(), to]);
    }
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = at.x + a, z = at.z + b, p = x * STEP, q = z * STEP;
      const t = Math.max(0, Math.min(1, ((p - from[0]) * dx + (q - from[1]) * dz) / lengthSq));
      if (Math.hypot(p - from[0] - t * dx, q - from[1] - t * dz) > 1.35 || !collision.clear(p, q, .235, false)) continue;
      const next = key(x, z), nextCost = at.cost + 1;
      if (nextCost >= (cost.get(next) ?? Infinity)) continue;
      cost.set(next, nextCost);
      parents.set(next, id);
      queue.push({ x, z, cost: nextCost, rank: nextCost + Math.abs(x - end[0]) + Math.abs(z - end[1]) });
    }
  }
  return null;
}

function ribbon(points) {
  const left = [], right = [];
  for (let i = 0; i < points.length; i++) {
    const before = span(points[Math.max(0, i - 1)], points[Math.max(1, i)]);
    const after = span(points[Math.min(i, points.length - 2)], points[Math.min(i + 1, points.length - 1)]);
    const nx = -before.dz - after.dz, nz = before.dx + after.dx;
    const length = Math.hypot(nx, nz);
    const scale = LINE_WIDTH / 2 / Math.max(.35, (nx * -after.dz + nz * after.dx) / length);
    const offset = [nx / length * scale, nz / length * scale];
    left.push(points[i].map((v, axis) => v + offset[axis]));
    right.push(points[i].map((v, axis) => v - offset[axis]));
  }
  return [...left, ...right.reverse()];
}

const decals = new Map();

export function pharmacyWaitingArea(floor) {
  const window = floor.windows.find(w => w.type === 'pharmacy');
  if (!window) return null;
  const edge = span(window.a, window.b), lineX = edge.x + 1.18;
  return {
    line: rectangle(lineX, edge.z, .045, 1.08),
    label: rectangle(lineX + .30, edge.z, .48, 1.08),
    collection: rectangle(edge.x + .62, edge.z, .47, 1.08),
    turn: rectangle(edge.x + 2.18, edge.z + .21, .54, .74, Math.PI / 2),
    x: lineX, z: edge.z,
  };
}

function pharmacyWaiting(group, floor, collision) {
  const area = pharmacyWaitingArea(floor);
  if (!area) return;
  const openings = openingClearances(floor);
  for (const polygon of [area.line, area.label, area.collection, area.turn]) {
    if (blocksOpening(polygon, openings) || !polygon.every(([x, z]) => collision.clear(x, z, .025, false)))
      throw new Error('急诊药房候药标线侵入门口或墙体');
  }
  const color = '#a78331';
  const line = surface(group, [area.line], .022, new THREE.MeshBasicMaterial({ color, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -6 }));
  line.renderOrder = 7;
  const map = canvasTex(640, 288, (ctx, w, h) => {
    ctx.fillStyle = color; ctx.textAlign = 'center';
    ctx.font = '700 66px "PingFang SC",sans-serif'; ctx.fillText('取药等候', w / 2, 105);
    ctx.font = '500 40px "PingFang SC",sans-serif'; ctx.fillText('请在黄线外等候', w / 2, 182);
    ctx.font = '500 29px sans-serif'; ctx.fillText('PLEASE WAIT BEHIND THE LINE', w / 2, 244);
  });
  const label = new THREE.Mesh(new THREE.PlaneGeometry(1.08, .48),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -8 }));
  label.name = '急诊药房 · 取药等候标线';
  label.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
  label.position.set(area.x + .30, .025, area.z);
  label.renderOrder = 10;
  group.add(label);
  const turn = new THREE.Mesh(new THREE.PlaneGeometry(.54, .74), arrowMaterial('取药', '#27776a'));
  turn.name = '急诊药房 · 转向取药箭头';
  turn.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
  turn.position.set(area.x + 1.0, .025, area.z + .21);
  turn.renderOrder = 10;
  group.add(turn);
  group.userData.pharmacyWaiting = area;
}
function arrowMaterial(name, color) {
  const key = `${name}:${color}`;
  if (!decals.has(key)) {
    const map = canvasTex(384, 640, (ctx, w, h) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(w / 2, 15); ctx.lineTo(w - 62, 186); ctx.lineTo(w / 2 + 38, 186);
      ctx.lineTo(w / 2 + 38, 317); ctx.lineTo(w / 2 - 38, 317); ctx.lineTo(w / 2 - 38, 186);
      ctx.lineTo(62, 186); ctx.closePath(); ctx.fill();
      ctx.textAlign = 'center';
      ctx.font = '700 53px "PingFang SC",sans-serif';
      const parts = name.split(' ');
      ctx.fillText(parts[0], w / 2, 432, w - 15);
      if (parts.length > 1) {
        ctx.font = '600 41px "PingFang SC",sans-serif';
        ctx.fillText(parts.slice(1).join(' '), w / 2, 499, w - 15);
      }
      ctx.fillRect(65, 551, w - 130, 7);
    });
    decals.set(key, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -8 }));
  }
  return decals.get(key);
}

export function floorRoutes(group, floor, collision) {
  const result = [];
  const waiting = pharmacyWaitingArea(floor);
  const reserved = waiting ? [waiting.line, waiting.label, waiting.collection, waiting.turn] : [];
  for (const [index, route] of ROUTES[floor.id].entries()) {
    const circulation = circulationCollision(floor, route, collision);
    const paths = route.points.slice(1).map((point, i) => pathBetween(circulation, route.points[i], point));
    const missing = paths.findIndex(path => !path);
    if (missing >= 0) throw new Error(`${floor.id}F ${route.name} 地面路线不连续：${route.points[missing]} → ${route.points[missing + 1]}`);
    const points = paths.flatMap((path, i) => i ? path.slice(1) : path);
    const record = { name: route.name, segments: paths, points, width: LINE_WIDTH, complete: true, arrows: 0 };
    // One joined outline removes coplanar overlaps at every grid step. Offset
    // the decal depth as well: a small Y lift alone still fights the floor in
    // long, grazing views. Each colour has a stable order at shared junctions.
    const material = new THREE.MeshBasicMaterial({ color: route.color, toneMapped: false,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 - index });
    const line = surface(group, [ribbon(points)], .016, material);
    line.name = `${route.name} · 连续地面引导线`;
    line.userData.keepSeparate = true;
    line.userData.floorRoute = route.name;
    line.renderOrder = 2 + index;
    let travelled = 0, nextArrow = 2.1;
    for (let i = 1; i < points.length; i++) {
      const edge = span(points[i - 1], points[i]);
      for (; nextArrow <= travelled + edge.length; nextArrow += 5.4) {
        const distance = nextArrow - travelled;
        if (distance < .65 || distance > edge.length - .65) continue;
        const x = points[i - 1][0] + edge.dx * distance, z = points[i - 1][1] + edge.dz * distance;
        const yaw = Math.atan2(-edge.dx, -edge.dz);
        const footprint = rectangle(x, z, .72, 1.18, yaw);
        if (!footprint.every(([x, z]) => circulation.clear(x, z, .025, false))
          || reserved.some(p => footprintsOverlap(p, footprint))) continue;
        const decal = new THREE.Mesh(new THREE.PlaneGeometry(.72, 1.18), arrowMaterial(route.name, route.color));
        decal.name = `${route.name} · 地面箭头`;
        decal.rotation.set(-Math.PI / 2, 0, yaw);
        decal.position.set(x, .019, z);
        decal.renderOrder = 10;
        group.add(decal);
        record.arrows++;
      }
      travelled += edge.length;
    }
    result.push(record);
  }
  group.userData.floorRoutes = result;
  pharmacyWaiting(group, floor, collision);
  return result;
}

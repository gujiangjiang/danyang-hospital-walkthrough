import * as THREE from 'three';
import { canvasTex } from './materials.js';
import { rectangle, span, surface } from './geometry.js';

// Waypoints stay in public circulation. Local path searches only go 1.35 m
// either side of each corridor segment, avoiding shortcuts through rooms.
export const ROUTES = {
  1: [
    { name: '抢救大厅', color: '#a24736', points: [[17.15, 41.8], [17.15, 37.15], [22.47, 37.15], [22.47, 35.85]] },
    { name: '影像检查 CT / DR', color: '#286f8e', points: [[16.9, 37.65], [7.35, 37.65], [7.35, 6.8], [22.05, 6.8], [33.27, 6.8]] },
    { name: '住院部 · 电梯', color: '#27776a', points: [[42.2, 28.8], [44.0, 25.0], [44.0, 16.1], [41.9, 15.1]] },
  ],
  2: [
    { name: '急诊检验 · 采样', color: '#286f8e', points: [[7.35, 6.8], [24.99, 6.8], [47.0, 6.8], [47.0, 5.95]] },
    { name: '急诊手术', color: '#27776a', points: [[7.35, 15.7], [7.35, 23.7], [6.5, 23.7]] },
    { name: 'DSA 介入', color: '#286f8e', points: [[7.35, 23.7], [7.35, 34.0], [15.95, 34.0], [15.95, 34.95]] },
  ],
  3: [
    { name: '急诊病房', color: '#27776a', points: [[40.6, 15.2], [31.5, 15.2], [26.8, 15.2]] },
    { name: 'EICU 重症监护', color: '#a24736', points: [[26.8, 15.2], [11.4, 15.2], [7.35, 15.5], [7.35, 22.2]] },
  ],
};

const STEP = .22;
function pathBetween(collision, from, to) {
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
      return path.reverse();
    }
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = at.x + a, z = at.z + b, p = x * STEP, q = z * STEP;
      const t = Math.max(0, Math.min(1, ((p - from[0]) * dx + (q - from[1]) * dz) / lengthSq));
      if (Math.hypot(p - from[0] - t * dx, q - from[1] - t * dz) > 1.35 || !collision.clear(p, q, .14, false)) continue;
      const next = key(x, z), nextCost = at.cost + 1;
      if (nextCost >= (cost.get(next) ?? Infinity)) continue;
      cost.set(next, nextCost);
      parents.set(next, id);
      queue.push({ x, z, cost: nextCost, rank: nextCost + Math.abs(x - end[0]) + Math.abs(z - end[1]) });
    }
  }
  return null;
}

const decals = new Map();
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
    decals.set(key, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
  }
  return decals.get(key);
}

export function floorRoutes(group, floor, collision) {
  const result = [];
  for (const route of ROUTES[floor.id]) {
    const paths = route.points.slice(1).map((point, i) => pathBetween(collision, route.points[i], point));
    const record = { name: route.name, segments: paths, complete: paths.every(Boolean), arrows: 0 };
    const material = new THREE.MeshBasicMaterial({ color: route.color, toneMapped: false });
    let sinceArrow = 3.3;
    for (const path of paths.filter(Boolean)) {
      for (let i = 1; i < path.length; i++) {
        const edge = span(path[i - 1], path[i]);
        surface(group, [rectangle(edge.x, edge.z, edge.length + .012, .055, edge.yaw)], .016, material);
        sinceArrow += edge.length;
        if (sinceArrow < 5.4 || i < 3 || i > path.length - 4) continue;
        const direction = span(path[Math.max(0, i - 3)], path[Math.min(path.length - 1, i + 3)]);
        const yaw = Math.atan2(-direction.dx, -direction.dz);
        if (!rectangle(edge.x, edge.z, .72, 1.18, yaw).every(([x, z]) => collision.clear(x, z, .025, false))) continue;
        const decal = new THREE.Mesh(new THREE.PlaneGeometry(.72, 1.18), arrowMaterial(route.name, route.color));
        decal.name = `${route.name} · 地面箭头`;
        decal.rotation.set(-Math.PI / 2, 0, yaw);
        decal.position.set(edge.x, .019, edge.z);
        group.add(decal);
        sinceArrow = 0;
        record.arrows++;
      }
    }
    result.push(record);
  }
  group.userData.floorRoutes = result;
  return result;
}

import { inPolygon } from '../../scene/spatial/polygons.js';
import { outdoorSurfaceAt } from '../../scene/spatial/outdoor-surfaces.js';

export function currentRoom(floor, x, z) {
  if (floor.structure) return floor.districts.find(room => inPolygon(room.poly, x, z))
    ?? { name: floor.title, kind: 'corridor' };
  if ((floor.exteriorCanopies ?? []).some(canopy => inPolygon(canopy.deck, x, z)))
    return { name: '住院部入口 · 门廊', kind: 'inpatient' };
  const outdoor = outdoorSurfaceAt(floor, x, z);
  if (outdoor) return { name: outdoor.name ?? '急诊药房 · 北门外平台与台阶', kind: outdoor.kind ?? 'pharmacy' };
  const pharmacy = floor.windows.find(w => w.type === 'pharmacy');
  if (pharmacy && x > pharmacy.a[0] + .12 && x < pharmacy.a[0] + 1.4
    && z > pharmacy.a[1] && z < pharmacy.b[1]) {
    return { name: '急诊药房 · 取药窗口', kind: 'pharmacy' };
  }
  if (floor.id === 2 && x > 17.12 && x < 19.95 && z > -1.08 && z < 4.89)
    return { name: '采样大厅', kind: 'sampling' };
  const ranked = floor.districts.map(p => ({ p, d: Math.hypot(x - p.x, z - p.z) }))
    .sort((a, b) => a.d - b.d);
  const enclosed = ranked.find(({ p, d }) => p.poly && d < 8.0 && inPolygon(p.poly, x, z));
  const fallback = floor.id === 1 && x > 33.8 && x < 49.0 && z > 14.9 && z < 30.2
    ? { name: '探视门厅', kind: 'inpatient' } : { name: '通行走廊', kind: 'corridor' };
  return enclosed?.p ?? (ranked[0]?.d < 3.85 ? ranked[0].p : fallback);
}

export function department(floor, room, x, z) {
  if (floor.id === 0) return '住院楼 B1';
  const inLobby = floor === 1 && (room.kind === 'inpatient' || room.name === '病员电梯厅'
    || (x > 34 && x < 49 && z > 14.1 && z < 35) || (x > 38.1 && x < 43.3 && z > 8.2 && z < 14.6));
  return inLobby ? '内科住院部入口' : '急诊部';
}

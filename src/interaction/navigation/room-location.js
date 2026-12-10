import { inPolygon } from '../../scene/spatial/polygons.js';
import { outdoorSurfaceAt } from '../../scene/spatial/outdoor-surfaces.js';

function polygonArea(poly) {
  const ringArea = ring => Math.abs(ring.reduce((sum, [x, z], i) => {
    const [a, b] = ring[(i + 1) % ring.length];
    return sum + x * b - z * a;
  }, 0) / 2);
  return Math.max(0, ringArea(poly[0]) - poly.slice(1).reduce((sum, hole) => sum + ringArea(hole), 0));
}

export function currentRoom(floor, x, z, { car } = {}) {
  if (car) {
    return { name: '电梯轿厢', kind: 'lift',
      area: Math.max(0, car.cabinWidth - .16) * Math.max(0, car.depth - .16) };
  }
  const stair = floor.stairs?.find(item => {
    const shape = floor.id >= 1 && floor.id <= 3 ? [item.enclosures[floor.id - 1]]
      : [[ [item.bounds[0], item.bounds[1]], [item.bounds[2], item.bounds[1]],
        [item.bounds[2], item.bounds[3]], [item.bounds[0], item.bounds[3]] ]];
    return shape[0]?.[0] && inPolygon(shape, x, z);
  });
  if (stair) {
    const shape = floor.id >= 1 && floor.id <= 3 ? [stair.enclosures[floor.id - 1]]
      : [[ [stair.bounds[0], stair.bounds[1]], [stair.bounds[2], stair.bounds[1]],
        [stair.bounds[2], stair.bounds[3]], [stair.bounds[0], stair.bounds[3]] ]];
    return { name: `${stair.id} 楼梯间`, kind: 'stair', area: polygonArea(shape) };
  }
  if (floor.structure) {
    const room = floor.districts.find(place => (place.locationPoly || place.poly)
      && inPolygon(place.locationPoly || place.poly, x, z));
    const poly = room?.locationPoly || room?.poly;
    return room ? { ...room, area: room.area ?? polygonArea(poly) } : { name: floor.title, kind: 'corridor' };
  }
  if (floor.court && inPolygon([floor.court], x, z))
    return { name: '内庭院 · 天井', kind: 'atrium', area: polygonArea([floor.court]) };
  if (floor.id === 1 && floor.atrium && inPolygon([floor.atrium], x, z))
    return { name: '住院部门厅 · 挑空', kind: 'atrium', area: polygonArea([floor.atrium]) };
  const cell = floor.rooms.find(poly => inPolygon(poly, x, z));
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
    return { name: '采样大厅', kind: 'sampling', ...(cell ? { area: polygonArea(cell) } : {}) };
  const ranked = floor.districts.map(p => ({ p, d: Math.hypot(x - p.x, z - p.z) }))
    .sort((a, b) => a.d - b.d);
  const enclosed = ranked.filter(({ p }) => (p.locationPoly || p.poly) && inPolygon(p.locationPoly || p.poly, x, z))
    .sort((a, b) => (a.p.area ?? polygonArea(a.p.locationPoly || a.p.poly))
      - (b.p.area ?? polygonArea(b.p.locationPoly || b.p.poly)) || a.d - b.d)[0];
  const area = place => place.area ?? ((place.locationPoly || place.poly)
    ? polygonArea(place.locationPoly || place.poly) : null);
  const named = place => {
    if (floor.id === 3 && place.ward) return `${place.ward}病房`;
    if (place.wardBathroom) return `${place.wardBathroom}病房卫生间`;
    if (place.wardBathroomAnte) return `${place.wardBathroomAnte}病房卫生间 · 盥洗前区`;
    return place.name;
  };
  if (enclosed?.p) return { ...enclosed.p, name: named(enclosed.p), area: area(enclosed.p) };
  const fallback = floor.id === 1 && x > 33.8 && x < 49.0 && z > 14.9 && z < 30.2
    ? { name: '探视门厅', kind: 'inpatient' } : { name: '通行走廊', kind: 'corridor' };
  if (cell) return { ...fallback, area: polygonArea(cell) };
  const nearby = ranked[0]?.d < 1.0 ? ranked[0].p : null;
  return nearby ? { ...nearby, name: named(nearby), area: area(nearby) } : fallback;
}

export function department(floor, room, x, z) {
  if (floor.id === 0) return '住院楼 B1';
  if (floor.structure) return '住院楼交通区';
  const inLobby = floor === 1 && (room.kind === 'inpatient' || room.name === '病员电梯厅'
    || (x > 34 && x < 49 && z > 14.1 && z < 35) || (x > 38.1 && x < 43.3 && z > 8.2 && z < 14.6));
  return inLobby ? '内科住院部入口' : '急诊部';
}

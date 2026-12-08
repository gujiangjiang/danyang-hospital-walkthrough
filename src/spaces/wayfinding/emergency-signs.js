import fireSafety from '../../data/generated/fire-safety-data.json';
import { span } from '../../scene/spatial/polygons.js';

export function emergencyWayfinding(signs, floor, group) {
  const source = fireSafety.floors.find(item => item.id === floor.id);
  if (!source) throw new RangeError(`缺少${floor.id}F消防疏散数据`);

  const result = { exits: [], routeSigns: [], skippedRouteArrows: [] };
  for (const exit of source.exits) {
    const edge = span(exit.a, exit.b);
    edge.depth = exit.depth;
    const normal = [-edge.dz, edge.dx];
    const facing = normal[0] * exit.approach[0] + normal[1] * exit.approach[1];
    const board = signs.emergencyHeader(edge, exit.height, facing < 0 ? -1 : 1, exit.id);
    if (!board) throw new Error(`安全出口缺少门头LED牌安装位置：${exit.id} / 建筑${floor.id + 13}`);
    result.exits.push(exit.id);
  }

  for (const route of source.routeArrows) {
    const nearestExit = Math.min(...source.exits.map(exit => Math.hypot(
      route.at[0] - exit.at[0], route.at[1] - exit.at[1])));
    if (nearestExit < 1.05) {
      result.skippedRouteArrows.push({ id: route.id, reason: '出口门头牌已覆盖该位置' });
      continue;
    }
    const board = signs.emergencyRoute(route.at[0], route.at[1], route.direction, route.id);
    if (!board) {
      result.skippedRouteArrows.push({ id: route.id, reason: '邻近墙段无足够安装净空' });
      continue;
    }
    result.routeSigns.push(route.id);
  }

  group.userData.emergencyWayfinding = result;
  return result;
}

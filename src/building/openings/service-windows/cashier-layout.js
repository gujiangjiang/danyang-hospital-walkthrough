import { span } from '../../../scene/spatial/polygons.js';

// C2815 keeps its CAD opening. Counter heights and the wheelchair knee
// recess are preview fittings, shared with the adjoining floor finish.
export function cashierBays(window) {
  const width = span(window.a, window.b).length / 2;
  return [
    { side: -1, sill: .77, title: '无障碍低位窗口', recess: -.27, baseDepth: .25 },
    { side: 1, sill: .96, title: '挂号 · 收费', recess: -.052, baseDepth: .30 },
  ].map(bay => ({ ...bay, width, x: bay.side * width / 2 }));
}

export function cashierFloorAprons(window) {
  const edge = span(window.a, window.b), wallFace = window.depth / 2;
  return cashierBays(window).flatMap(bay => {
    const face = bay.recess + bay.baseDepth / 2;
    if (face >= wallFace) return [];
    // Fill only the public side of the recessed base. World coordinates keep
    // the tile grid continuous with the hall, including its 1 mm CAD rounding.
    const ring = [[bay.x - bay.width / 2, face], [bay.x + bay.width / 2, face],
      [bay.x + bay.width / 2, wallFace], [bay.x - bay.width / 2, wallFace]]
      .map(([along, normal]) => [edge.x + edge.dx * along - edge.dz * normal,
        edge.z + edge.dz * along + edge.dx * normal].map(value => Math.round(value * 1000) / 1000));
    return [[ring]];
  });
}

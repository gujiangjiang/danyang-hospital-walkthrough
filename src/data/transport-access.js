import templates from './generated/transport-templates.json';
import { inPolygon, rectangle, span } from '../scene/spatial/polygons.js';

export const RENOVATION_NOTICE = '装修中，区域暂未开放';

// Geometry, fixtures and door dimensions come from one reviewed 3F template.
// 1–3F retain their CAD shells; frame floors repeat the same interior with
// only the actual stair range and lift stops selecting component instances.
export function transportAccess(floor) {
  const areas = templates.areas.filter(area => area.stair
    ? floor.stairs.some(stair => stair.id === area.stair)
    : floor.lifts.some(lift => area.lifts.includes(lift.id)))
    // The basement slab supports the entire stairwell footprint. Use one
    // continuous finish there instead of repeating the upper-storey opening.
    .map(area => floor.id === 0 && area.stair ? { ...area, surface: area.walkable } : area);
  const doors = areas.flatMap(area => area.doors.map(source => {
    const edge = span(source.a, source.b), nx = -edge.dz, nz = edge.dx;
    const inside = direction => area.walkable.some(poly => inPolygon(poly,
      edge.x + nx * .55 * direction, edge.z + nz * .55 * direction));
    const side = inside(1) ? 1 : -1;
    return { ...source, locked: !source.internal, normal: [nx * side, nz * side],
      name: `${area.name}${source.internal ? '通道门' : '出口'}` };
  }));
  // A non-stopping shaft is a finished blind wall, never a phantom lift door.
  const seals = areas.flatMap(area => (area.lifts || []).filter(id => !floor.lifts.some(lift => lift.id === id))
    .map(id => {
      const lift = templates.lifts.find(lift => lift.id === id), [x, z] = lift.front;
      return [rectangle(x, z, lift.width + .30, .30, Math.atan2(...lift.normal))];
    }));
  return { areas, lobbies: areas.filter(area => area.lifts).map(area => ({ ...area,
    lifts: area.lifts.filter(id => floor.lifts.some(lift => lift.id === id)), polygon: area.walkable[0] })),
    walls: [...areas.flatMap(area => [...area.walls, ...area.columns]), ...seals], seals, doors,
    walkable: areas.flatMap(area => area.walkable) };
}

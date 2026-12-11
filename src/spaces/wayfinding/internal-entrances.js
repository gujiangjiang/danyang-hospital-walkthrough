import { inPolygon } from '../../scene/spatial/polygons.js';
import { resuscitationEntrances } from './resuscitation-entrances.js';

const internalKinds = new Set(['clinic', 'dental', 'ecg', 'ct', 'dr', 'ultrasound', 'control',
  'treatment', 'duty', 'office', 'store', 'plant', 'prep', 'scrub', 'wash', 'resus', 'nurse', 'service', 'or', 'dsa']);

// Across a connection between two different functional rooms, each approach
// names the destination. Toilets, ward partitions and the two same-use lavage
// spaces retain their existing, deliberately unsigned internal-door rules.
export function internalEntrances(floor, item, edge) {
  const rescue = resuscitationEntrances(floor, edge);
  if (rescue.length) return rescue;
  if (item.wardAntePartition || item.wardBathroomAnte
    || floor.id === 1 && Math.hypot(edge.x - 33.9195, edge.z - 26.101) < .02) return [];
  const sides = [-1, 1].map(side => {
    const rooms = floor.districts.filter(room => room.poly && room.area < 100
      && internalKinds.has(room.kind) && !room.noDoorSign && !room.ward && !room.wardStorage
      && !room.privateRestroom && !room.wardBathroom && !room.restroomAnte && !room.wardBathroomAnte
      && !(room.kind === 'wash' && /卫生|淋浴|盥洗/.test(room.name))
      && [.18, .32, .55].some(gap => inPolygon(room.poly,
        edge.x - edge.dz * side * ((item.depth || .18) / 2 + gap),
        edge.z + edge.dx * side * ((item.depth || .18) / 2 + gap))));
    rooms.sort((a, b) => a.area - b.area || Number(!a.sourceLabel) - Number(!b.sourceLabel)
      || Math.hypot(a.x - edge.x, a.z - edge.z) - Math.hypot(b.x - edge.x, b.z - edge.z));
    if (!rooms.length) return null;
    const first = rooms[0], names = rooms.filter(room => room.poly === first.poly).map(room => room.name);
    const title = names.includes('污洗') && names.includes('晾晒') ? '污洗/晾晒'
      : first.kind === 'dsa' ? 'DSA手术室' : first.name;
    return { room: first, title, outward: -side };
  });
  if (sides.some(side => !side) || sides[0].room.poly === sides[1].room.poly
    || sides[0].title === sides[1].title) return [];
  return sides;
}

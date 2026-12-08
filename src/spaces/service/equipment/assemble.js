import { boundaryDistanceSq, inPolygon, rectangle } from '../../../scene/spatial/polygons.js';
import { finishEquipment } from '../../../render/geometry/finish-model.js';
import { footprintsOverlap } from '../../../scene/spatial/opening-clearance.js';
import { sizes } from '../../../models/equipment/building/footprints.js';
import { rack } from '../../../models/equipment/building/network/rack.js';
import { power } from '../../../models/equipment/building/electrical/power-cabinet.js';
import { air } from '../../../models/equipment/building/hvac/air-handler.js';
import { auxiliary } from '../../../models/equipment/building/auxiliary-cabinet.js';

function typesFor(names) {
  if (names.some(n => /弱电|网络|服务器/.test(n))) return ['network', 'server'];
  if (names.includes('UPS')) return ['ups', 'battery'];
  if (names.some(n => /配电/.test(n))) return ['electrical', 'electrical'];
  if (names.some(n => /水处理/.test(n))) return ['water'];
  if (names.some(n => /汇流/.test(n))) return ['gas'];
  if (names.some(n => /新风/.test(n))) return names.some(n => /排烟/.test(n)) ? ['fresh', 'exhaust'] : ['fresh'];
  if (names.some(n => /排烟|风机/.test(n))) return ['exhaust', 'hvac'];
  if (names.some(n => /空调|^机房$/.test(n))) return ['hvac', 'electrical'];
  return ['mechanical'];
}

export function furnishEquipmentRooms(rig, floor) {
  const rooms = new Map();
  for (const r of floor.districts.filter(r => r.kind === 'plant' && r.poly)) {
    if (!rooms.has(r.poly)) rooms.set(r.poly, []);
    rooms.get(r.poly).push(r);
  }
  const windowSamples = floor.windows.flatMap(({ a, b }) => [a, b, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]]);
  const audits = [];
  for (const [poly, labels] of rooms) {
    const ring = poly[0], xs = ring.map(p => p[0]), zs = ring.map(p => p[1]);
    const left = Math.min(...xs), right = Math.max(...xs), north = Math.min(...zs), south = Math.max(...zs);
    const nearbyWindows = windowSamples.filter(([x, z]) => x > left - .14 && x < right + .14 && z > north - .14 && z < south + .14);
    rig.defer(labels.map(r => r.name).join('/'), [left, north, right, south], rig => {
    const audit = { names: labels.map(r => r.name), anchor: [labels[0].x, labels[0].z], units: [], missing: [] };
    const bays = [];
    const types = labels.some(r => r.sourceLabel === '机房' && r.name === '新风机房')
      ? ['fresh', 'electrical'] : typesFor(audit.names);
    for (const [index, type] of types.entries()) {
      const [w, d] = sizes[type], item = ['network', 'server'].includes(type) ? rack(type)
        : ['ups', 'battery', 'electrical'].includes(type) ? power(type)
        : ['fresh', 'exhaust', 'hvac'].includes(type) ? air(type, floor.ceiling) : auxiliary(type);
      item.name = `${audit.names.join('/')} · ${type} ${index + 1}`;
      const candidates = [];
      for (let x = left + .30; x <= right - .29; x += .16) for (let z = north + .30; z <= south - .29; z += .16) {
        for (const yaw of [0, Math.PI, Math.PI / 2, -Math.PI / 2]) {
          const footprint = rectangle(x, z, w + .025, d + .025, yaw);
          if (!footprint.every(([a, b]) => inPolygon(poly, a, b))) continue;
          const frontDistance = d / 2 + .58;
          const front = [x + Math.sin(yaw) * frontDistance, z + Math.cos(yaw) * frontDistance];
          if (!inPolygon(poly, ...front) || !rig.collision.clear(...front, .40, false)) continue;
          const aisle = rectangle(...front, Math.max(.80, w), .82, yaw);
          if (bays.some(b => footprintsOverlap(footprint, b.aisle) || footprintsOverlap(aisle, b.footprint))) continue;
          const nearWindow = nearbyWindows.some(([a, b]) => inPolygon([footprint], a, b) || boundaryDistanceSq([footprint], a, b) < .14 ** 2);
          if (nearWindow) continue;
          const back = [x - Math.sin(yaw) * d / 2, z - Math.cos(yaw) * d / 2];
          const score = boundaryDistanceSq(poly, ...back) * 12 + Math.hypot(x - labels[0].x, z - labels[0].z) * .025;
          candidates.push({ x, z, yaw, footprint, aisle, front, score });
        }
      }
      candidates.sort((a, b) => a.score - b.score);
      const at = candidates.find(p => rig.place(item, p.x, p.z, p.yaw, [w, d]));
      if (!at) { audit.missing.push(type); continue; }
      bays.push(at);
      audit.units.push({ type, name: item.name, x: at.x, z: at.z, yaw: at.yaw, size: [w, d], front: at.front });
      finishEquipment(item);
    }
    audits.push(audit);
    });
  }
  rig.group.userData.equipmentRooms = audits;
}

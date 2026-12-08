import layouts from './private-layouts.json';
import { squatToilet } from '../../models/sanitary/squat-toilet.js';
import { finishEquipment } from '../../render/geometry/finish-model.js';
import { SEATED_TOILET_SIZE, seatedToilet } from '../../models/sanitary/seated-toilet.js';

export function furnishPrivateRestrooms(rig, floor) {
  const audit = [];
  for (const room of layouts.filter(r => r.floor === floor.id)) {
    const { kind, at: [x, z], degrees } = room.toilet;
    rig.defer(room.name, [x - 1, z - 1, x + 1, z + 1], rig => {
    const item = kind === 'seated' ? seatedToilet() : squatToilet();
    item.name = `${room.name} · ${kind === 'seated' ? '坐便器' : '蹲便器'}`;
    item.userData.privateRestroom = { id: room.id, kind };
    const size = kind === 'seated' ? SEATED_TOILET_SIZE : [.58, .76];
    const placed = rig.place(finishEquipment(item), x, z, degrees * Math.PI / 180, size);
    audit.push({ id: room.id, kind, at: [x, z], degrees, placed });
    });
  }
  rig.group.userData.privateRestrooms = audit;
}

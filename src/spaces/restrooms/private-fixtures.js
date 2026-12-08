import layouts from './private-layouts.json';
import { squatToilet } from '../../models/sanitary/squat-toilet.js';
import { finishEquipment } from '../../render/geometry/finish-model.js';
import { SEATED_TOILET_SIZE, seatedToilet } from '../../models/sanitary/seated-toilet.js';
import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { block, pane } from '../../render/geometry/mesh-primitives.js';
import { addSlottedFloorDrain } from '../../models/sanitary/floor-drain.js';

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
    if (room.mirror || room.drain) {
      const accessories = new THREE.Group(); accessories.name = `${room.name} · 镜子与地漏`;
      accessories.userData.privateRestroomAccessories = { id: room.id };
      if (room.mirror) {
        const mirror = new THREE.Group();
        block(mirror, MAT.aluminium, 0, 1.66, 0, .52, .72, .012);
        pane(mirror, MAT.mirror, 0, 1.66, .007, .496, .696);
        mirror.position.set(room.mirror.at[0], 0, room.mirror.at[1]);
        mirror.rotation.y = room.mirror.degrees * Math.PI / 180;
        accessories.add(mirror);
      }
      if (room.drain) addSlottedFloorDrain(accessories, room.drain[0], .013, room.drain[1]);
      rig.group.add(finishEquipment(accessories));
    }
    });
  }
  rig.group.userData.privateRestrooms = audit;
}

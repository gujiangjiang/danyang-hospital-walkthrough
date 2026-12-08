import { seatedToilet } from '../../models/sanitary/seated-toilet.js';
import { handWashBasin } from '../../models/sanitary/hand-wash-basin.js';
import { urinal } from '../../models/sanitary/urinal.js';
import { squatToilet } from '../../models/sanitary/squat-toilet.js';
import { RESTROOMS, fixtureSize } from './public-layouts.js';
import { finishEquipment } from '../../render/geometry/finish-model.js';
import { toiletGrabRails } from '../../models/sanitary/toilet-grab-rails.js';
import { onObject } from '../../scene/placement/mount-object.js';

export function furnishPublicRestrooms(rig, floor) {
  for (const restroom of RESTROOMS[floor.id]) {
    for (const fixture of restroom.fixtures) {
      rig.defer(restroom.name, [fixture.x - 1, fixture.z - 1, fixture.x + 1, fixture.z + 1], rig => {
        const { x, z, yaw, kind } = fixture;
        const item = kind === 'basin' ? handWashBasin()
          : kind === 'accessible' || kind === 'seated' ? seatedToilet()
          : kind === 'urinal' ? urinal() : squatToilet({ cubicle: fixture.cubicle });
        item.name = `${restroom.name} · ${item.name}`;
        item.userData.restroomFixture = { id: restroom.id, kind };
        const placed = rig.place(item, x, z, yaw, fixtureSize(fixture));
        if (placed && kind === 'accessible') {
          const rails = finishEquipment(toiletGrabRails({ offset: .39, back: -.365, accessible: true }));
          rails.name = `${restroom.name} · ${rails.name}`;
          rails.userData.restroomRails = { id: restroom.id };
          onObject(rig.group, rails, x, 0, z, yaw);
        }
        if (import.meta.env.DEV) rig.restroomAudit.push({ room: restroom.id, kind, placed });
      });
    }
  }
}

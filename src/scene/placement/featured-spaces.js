import { furnishEmergencyArrival } from '../../spaces/emergency/arrival.js';
import { furnishImagingSuite } from '../../spaces/imaging/diagnostic-suite.js';
import { furnishResuscitationHall } from '../../spaces/emergency/resuscitation-hall.js';
import { furnishInfusionFloor } from '../../spaces/infusion/public-area.js';
import { furnishSurgicalShowcase } from '../../spaces/surgery/featured-rooms.js';
import { furnishWardSigns } from '../../spaces/ward/corridor-signs.js';
import { furnishWardRooms } from '../../spaces/ward/patient-rooms.js';
import { furnishWardCommonAreas } from '../../spaces/ward/common-areas.js';

function featuredPlacement(rig, floor) {
  const { signs } = rig;
  const place = (create, x, z, yaw, size, check = true) => rig.defer('室内陈设',
    [x - 2, z - 2, x + 2, z + 2], r => r.place(create(), x, z, yaw, size, check));
  const fixed = (create, x, z, yaw, size) => place(create, x, z, yaw, size, false);
  const bed = (x, z, ...options) => rig.defer('病床与床旁设备',
    [x - 2, z - 2, x + 2, z + 2], r => r.bed(x, z, ...options));
  const banner = (x, z, yaw, w, title, sub, arrow, centered = true, back) => signs.hanging(x, z, yaw, w, title, sub, {
    category: 'direction', arrow, centered,
    back: back || { title: floor.id === 1 ? '急救大厅 · 出入口' : '电梯 · 楼层导览', sub: 'LIFT / EXIT', arrow: 'arrow-up' },
  });
  return { place, fixed, bed, banner };
}

export function furnishFeaturedSpaces(rig, floor, taskPanels) {
  const placement = featuredPlacement(rig, floor);
  if (floor.id === 1) {
    furnishEmergencyArrival(rig, floor, placement);
    furnishImagingSuite(rig, floor, placement);
    furnishResuscitationHall(rig, placement);
  } else if (floor.id === 2) {
    furnishInfusionFloor(rig, floor, placement);
    furnishSurgicalShowcase(rig, floor, taskPanels, placement);
  } else {
    furnishWardSigns(placement);
    furnishWardRooms(rig, floor);
    furnishWardCommonAreas(rig, placement);
  }
}

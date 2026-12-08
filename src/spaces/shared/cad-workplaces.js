import { dressNurseStation, furnishNurseStation } from '../nursing-stations/assemble.js';
import { placePhone, placePrinter } from '../../scene/placement/office-devices.js';
import { furnishGuideCounter } from '../public/lobby/guide-counter.js';
import { furnishPediatrics } from '../clinics/pediatrics.js';
import { tracedWorktop } from './counter-workspaces.js';
import { E } from '../../scene/spatial/headings.js';

export function cadWorkplaces(rig, floor) {
  if (floor.id === 1) {
    furnishNurseStation(rig, floor, 'resuscitation');
    furnishGuideCounter(rig, floor);
  } else if (floor.id === 2) {
    furnishPediatrics(rig, floor);
    // 建筑15：护士站、穿刺共用 L 台，外侧 3600 / 6550 mm。
    tracedWorktop(rig, [[17.20, 16.637, 20.798, 17.437], [19.998, 17.437, 20.798, 22.288]],
      [[18.11, 17.06, 0], [19.16, 17.06, 0], [20.27, 19.24, E], [20.27, 21.34, E]],
    null, true);
    dressNurseStation(rig.group, floor, 'infusion');
    placePrinter(rig.group, 'station-infusion', 20.40, 1.055, 17.04);
    placePhone(rig.group, 'station-infusion', 20.42, 1.055, 18.20, E);
  } else {
    furnishNurseStation(rig, floor, 'ward');
    furnishNurseStation(rig, floor, 'eicu');
  }
}

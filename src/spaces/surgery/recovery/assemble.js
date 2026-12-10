import { clinicalCollision } from '../../../scene/spatial/mesh-collision.js';
import { recoveryPendant } from '../../../models/equipment/medical/suspended/recovery-pendant.js';
import { hospitalBed } from '../../../models/equipment/medical/beds/hospital-bed.js';
import { ceilingIvTrack } from '../../../models/equipment/medical/infusion/ceiling-iv-track.js';
import { flatNurseStationCounter, NURSE_STATION_WORKTOP } from '../../../models/furniture/counters/nurse-station-counter.js';
import { medicationCounter } from '../../../models/furniture/storage/medication-counter.js';
import { officeChair } from '../../../models/furniture/seating/office-chair.js';
import { computer } from '../../../models/equipment/office/computer.js';
import { onObject } from '../../../scene/placement/mount-object.js';
import { placePhone } from '../../../scene/placement/office-devices.js';
import { TURN } from '../../../scene/spatial/headings.js';

function recovery(rig, floor) {
  // 建筑15 0层18163–18305: all four heads are at the south wall.
  // The wider preview patient bed requires a small westward inset on bed 1
  // to keep its headboard clear of the original southwest column.
  for (const [index, x] of [-.70, .984, 2.584, 4.184].entries()) {
    const number = index + 1, z = 38.29;
    const bed = hospitalBed();
    bed.name = `恢复区 · ${number}床`;
    bed.userData.recovery = { role: 'bed', number };
    if (!rig.place(bed, x, z, Math.PI, [1.03, 2.14])) throw new Error('恢复床侵入原墙或门洞：' + number);
    const pendant = recoveryPendant(floor.ceiling, number);
    rig.place(pendant, x, z, Math.PI);
    clinicalCollision(rig.collision, pendant);
    const track = ceilingIvTrack(floor.ceiling);
    track.name = `恢复区 · ${number}床轨道输液架`;
    track.userData.recovery = { role: 'iv', number };
    rig.place(track, x + .50, z - .25, Math.PI);
    clinicalCollision(rig.collision, track);
  }
}

function recoveryNurseStation(rig) {
  // 建筑15：工作台沿 C1812 观察窗，东墙柜列收在两端柱之间，避开 M1523 和 M1023。
  const deskSize = [2.24, .48], cabinetSize = [3.46, .50];
  const desk = flatNurseStationCounter(...deskSize);
  desk.name = '恢复区护士站 · 窗前工作台';
  onObject(desk, computer({ scale: .81 }), -.07, NURSE_STATION_WORKTOP, -.055, 0);
  placePhone(desk, '恢复区护士站', -.72, NURSE_STATION_WORKTOP, .015);
  const chair = officeChair();
  chair.name = '恢复区护士站 · 工位椅';
  const [w, d] = cabinetSize;
  const cabinet = medicationCounter({ w, d, bays: 4 });
  cabinet.name = '恢复区护士站 · 储物柜列';

  if (!rig.place(desk, 6.29, 36.90, TURN, deskSize)
    || !rig.place(chair, 6.93, 36.97, -TURN, [.56, .60])
    || !rig.place(cabinet, 8.53, 37.51, -TURN, cabinetSize)) throw new Error('恢复区护士站家具占地受阻');
}

export function furnishSurgicalRecovery(rig, floor) {
  if (floor.id !== 2) return;
  rig.defer('恢复区床位与吊装设备', [-1.64, 35.53, 5.80, 39.44], r => recovery(r, floor));
  rig.defer('恢复区护士站', [6.02, 35.53, 8.80, 40.67], recoveryNurseStation);
}

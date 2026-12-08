import { clinicalCollision } from '../../../scene/spatial/mesh-collision.js';
import { finishEquipment } from '../../../render/geometry/finish-model.js';
import { recoveryPendant } from '../../../models/equipment/medical/suspended/recovery-pendant.js';
import { hospitalBed } from '../../../models/equipment/medical/beds/hospital-bed.js';
import { bedsideCabinet } from '../../ward/bedside-cabinet.js';
import { ceilingIvTrack } from '../../../models/equipment/medical/infusion/ceiling-iv-track.js';

function recovery(rig, floor) {
  // 建筑15 0层18163–18305: all four heads are at the south wall.
  // The wider preview patient bed requires a small westward inset on bed 1
  // to keep its headboard clear of the original southwest column.
  for (const [index, x] of [-.70, .984, 2.584, 4.184].entries()) {
    const number = index + 1, z = 38.29;
    const bed = finishEquipment(hospitalBed());
    bed.name = `恢复区 · ${number}床`;
    bed.userData.recovery = { role: 'bed', number };
    if (!rig.place(bed, x, z, Math.PI, [1.03, 2.14])) throw new Error('恢复床侵入原墙或门洞：' + number);
    const bedside = bedsideCabinet();
    bedside.scale.set(.86, 1, .90); // Compact footprint beside the original recovery beds/column.
    bedside.name = `恢复区 · ${number}床床头柜`;
    bedside.userData.recovery = { role: 'bedside', number };
    if (!rig.place(bedside, x - .73, 38.95, Math.PI, [.38, .42])) throw new Error('恢复区床头柜无法安装：' + number);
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

export function furnishSurgicalRecovery(rig, floor) {
  if (floor.id !== 2) return;
  rig.defer('恢复区床位与吊装设备', [-1.64, 35.53, 5.80, 39.44], r => recovery(r, floor));
}

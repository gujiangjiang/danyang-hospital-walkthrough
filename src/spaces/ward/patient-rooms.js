import { WARD_ROOMS } from '../../ward-layout.js';
import { mountWardHeadwall, wardHeadwallRuns } from '../../bed-headwall.js';
import { furnishWardStorage, wardStorageBounds } from '../../ward-storage.js';
import { mountWardBedsideCabinets } from '../../bedside-cabinet.js';

export function furnishWardRooms(rig, floor) {
  for (const room of WARD_ROOMS) {
    const xs = room.beds.map(bed => bed.x), zs = room.beds.map(bed => bed.z);
    const runs = wardHeadwallRuns(floor, room);
    const storage = wardStorageBounds(room.code);
    // Both sides of the ward load the complete room fit-out atomically,
    // including cabinets in the CAD anteroom rather than only the beds.
    rig.defer(`${room.title} · 病床、柜列与连续设备带`, [Math.min(...xs, storage[0]) - 2, Math.min(...zs, storage[1]) - 2,
      Math.max(...xs, storage[2]) + 2, Math.max(...zs, storage[3]) + 2], r => {
      for (const run of runs) {
        for (const info of run.beds) {
          if (!r.bed(info.x, info.z, info.yaw, false, true, null, 0, { ...info, headwallBelowWindow: run.belowWindow }))
            throw new Error('普通病房病床无法安装：' + room.code + '-' + info.number);
        }
        mountWardHeadwall(r, run);
      }
      mountWardBedsideCabinets(r, floor, room);
      furnishWardStorage(r, floor, room.code);
    });
  }
}

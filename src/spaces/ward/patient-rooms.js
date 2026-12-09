import { WARD_ROOMS } from './layout.js';
import { binPair, WASTE_BIN_PAIR_SIZE } from '../../models/fixtures/waste-bin.js';
import { headwallRuns, mountHeadwallRun } from './headwall.js';
import { furnishWardStorage, wardStorageBounds } from './storage/assemble.js';
import { mountWardBedsideCabinets } from './bedside-cabinet.js';
import { mountBedsideTracks } from './bedside-tracks.js';
import { WARD_WASTE_BINS } from './waste-bin-layouts.js';

export function furnishWardRooms(rig, floor) {
  for (const room of WARD_ROOMS) {
    const xs = room.beds.map(bed => bed.x), zs = room.beds.map(bed => bed.z);
    const runs = headwallRuns(floor, room);
    const storage = wardStorageBounds(room.code);
    const [binX, binZ, degrees] = WARD_WASTE_BINS[room.code];
    const binYaw = degrees * Math.PI / 180;
    rig.signs.reserveLowRoute(binX, binZ, ...WASTE_BIN_PAIR_SIZE, binYaw);
    // Both sides of the ward load the complete room fit-out atomically,
    // including cabinets in the CAD anteroom rather than only the beds.
    rig.defer(`${room.title} · 病床、柜列与连续设备带`, [Math.min(...xs, storage[0]) - 2, Math.min(...zs, storage[1]) - 2,
      Math.max(...xs, storage[2]) + 2, Math.max(...zs, storage[3]) + 2], r => {
      for (const run of runs) {
        for (const info of run.beds) {
          if (!r.bed(info.x, info.z, info.yaw, { wardInfo: { ...info, headwallBelowWindow: run.belowWindow } }))
            throw new Error('普通病房病床无法安装：' + room.code + '-' + info.number);
        }
        mountHeadwallRun(r, run);
      }
      const cabinets = mountWardBedsideCabinets(r, floor, room);
      furnishWardStorage(r, floor, room.code);
      mountBedsideTracks(r, floor, room, cabinets);
      const bins = binPair();
      bins.name = `${bins.name} · ${room.title}`;
      if (!r.place(bins, binX, binZ, binYaw, WASTE_BIN_PAIR_SIZE)) throw new Error('病房桶组缺少净空：' + room.code);
    });
  }
}

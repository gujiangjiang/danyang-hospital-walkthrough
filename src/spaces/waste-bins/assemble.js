import { binPair, generalWasteBin, medicalWasteBin, WASTE_BIN_PAIR_SIZE, WASTE_BIN_SIZE } from '../../models/fixtures/waste-bin.js';
import { CLINICAL_WASTE_BINS } from './clinical-layouts.js';

const variants = {
  general: [generalWasteBin, WASTE_BIN_SIZE],
  medical: [medicalWasteBin, WASTE_BIN_SIZE],
  pair: [binPair, WASTE_BIN_PAIR_SIZE],
};

export function furnishWasteBins(rig, floor) {
  for (const [room, ...positions] of CLINICAL_WASTE_BINS[floor.id]) {
    const bins = positions.map(([type, x, z, degrees = 0]) => {
      const [create, size] = variants[type], yaw = degrees * Math.PI / 180;
      rig.signs.reserveLowRoute(x, z, ...size, yaw);
      return { create, size, x, z, yaw };
    });
    const xs = bins.map(bin => bin.x), zs = bins.map(bin => bin.z);
    const bounds = [Math.min(...xs) - .45, Math.min(...zs) - .45, Math.max(...xs) + .45, Math.max(...zs) + .45];
    rig.defer(`${room} · 垃圾桶`, bounds, target => {
      for (const { create, size, x, z, yaw } of bins) {
        const bin = create();
        bin.name = `${bin.name} · ${room}`;
        if (!target.place(bin, x, z, yaw, size) && import.meta.env.DEV)
          throw new Error(`${bin.name}摆位净空不足`);
      }
    });
  }
}

import { binPair, generalWasteBin, medicalWasteBin, WASTE_BIN_PAIR_SIZE, WASTE_BIN_SIZE } from '../../models/fixtures/waste-bin.js';
import { RESTROOM_WASTE_BINS } from '../restrooms/waste-bin-layouts.js';
import { CLINICAL_WASTE_BINS } from './clinical-layouts.js';
import { SUPPORT_WASTE_BINS } from './support-layouts.js';

const variants = {
  general: [generalWasteBin, WASTE_BIN_SIZE],
  medical: [medicalWasteBin, WASTE_BIN_SIZE],
  pair: [binPair, WASTE_BIN_PAIR_SIZE],
};

export function furnishWasteBins(rig, floor) {
  const layouts = [...CLINICAL_WASTE_BINS[floor.id], ...SUPPORT_WASTE_BINS[floor.id], ...RESTROOM_WASTE_BINS[floor.id]];
  for (const [room, ...positions] of layouts) {
    const bins = positions.map(([type, x, z, degrees = 0, scale = 1]) => {
      const [create, footprint] = variants[type], yaw = degrees * Math.PI / 180;
      const size = footprint.map(dimension => dimension * scale);
      rig.signs.reserveLowRoute(x, z, ...size, yaw);
      return { create, size, scale, x, z, yaw };
    });
    const xs = bins.map(bin => bin.x), zs = bins.map(bin => bin.z);
    const bounds = [Math.min(...xs) - .45, Math.min(...zs) - .45, Math.max(...xs) + .45, Math.max(...zs) + .45];
    rig.defer(`${room} · 垃圾桶`, bounds, target => {
      for (const { create, size, scale, x, z, yaw } of bins) {
        const bin = create();
        bin.name = `${bin.name} · ${room}`;
        bin.scale.setScalar(scale);
        if (!target.place(bin, x, z, yaw, size) && import.meta.env.DEV)
          throw new Error(`${bin.name}摆位净空不足`);
      }
    });
  }
}

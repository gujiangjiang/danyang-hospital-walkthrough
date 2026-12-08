import { nebulizerCounter } from '../../models/equipment/medical/infusion/nebulizer-counter.js';
import { nebulizerStool } from '../../models/furniture/seating/nebulizer-stool.js';
import { E, W } from '../../scene/spatial/headings.js';

// 建筑15 PM-固定家具4928 and the four FF-活动家具 symbols: the wall
// fixes the back of the counter, while the stools face it from the west.
const COUNTER = { front: 27.148, back: 27.867, north: 10.558, south: 13.555 };
const STOOLS = [11.07, 11.80, 12.53, 13.25];

export function furnishNebulization(rig) {
  const { front, back, north, south } = COUNTER;
  const width = south - north, depth = back - front;
  const x = (front + back) / 2, z = (north + south) / 2;
  rig.signs.wall(back, 1.86, z, E, 1.54, .37, '雾化台', 'NEBULIZATION', { theme: 'clinical', kind: 'tall' });
  rig.defer('儿童输液 · 雾化台与四个凳子', [26.42, north, back, south], room => {
    const counter = nebulizerCounter(width, depth, STOOLS.map(at => at - z));
    if (!room.place(counter, x, z, E, [width, depth])) throw new Error('雾化台缺少东墙净空');
    for (const [index, at] of STOOLS.entries()) {
      const stool = nebulizerStool();
      stool.name = `雾化台 · ${index + 1} 号凳`;
      stool.userData.nebulizerStool = index + 1;
      if (!room.place(stool, 26.72, at, W, [.50, .54])) throw new Error('雾化台座席缺少净空：' + (index + 1));
    }
  });
}

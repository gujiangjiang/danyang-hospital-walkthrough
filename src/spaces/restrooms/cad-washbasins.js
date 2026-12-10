import { handWashBasin } from '../../models/sanitary/hand-wash-basin.js';
import { scrubStation as scrubSink } from '../../models/sanitary/scrub-station.js';
import { vanityBank } from '../../models/sanitary/vanity-bank.js';
import { TURN } from '../../scene/spatial/headings.js';

export function cadWashbasins(rig, floor) {
  for (const basin of floor.washbasins || []) {
    // One 建筑14 symbol sits beside the east face of a structural column
    // rather than a wall. Rotate it onto that column so its backsplash and
    // the floor-reaching drain both have a real fixing point. In the laboratory,
    // close the small gap between the drawn basin and the finished wall face.
    const columnMount = floor.id === 1
      && Math.abs(basin.at[0] - 21.558) < .01
      && Math.abs(basin.at[1] - 13.766) < .01;
    const [sourceX, sourceZ] = columnMount ? [21.13, 13.95] : basin.at;
    const womenWashWall = floor.id === 2 && Math.abs(sourceX - 50.724) < .002
      && sourceZ > 20.99 && sourceZ < 21.71;
    const dsaWashWall = floor.id === 2 && Math.abs(sourceX - 23.783) < .002 && Math.abs(sourceZ - 36.857) < .002;
    // Set the 227 mm-deep backsplash against the finished masonry.
    const x = womenWashWall ? 50.680 : dsaWashWall ? 23.722 : sourceX;
    const samplingWall = floor.id === 2 && Math.abs(x - 23.34) < .01 && Math.abs(sourceZ - 3.704) < .01;
    const labSouthWall = floor.id === 2 && x > 26 && x < 52.10 && Math.abs(sourceZ - 5.333) < .01;
    const z = samplingWall ? 3.774 : labSouthWall ? 5.382 : sourceZ;
    const yaw = columnMount ? TURN : basin.yaw;
    rig.signs.reserveLowRoute(x, z, .66, .57, yaw);
    rig.defer('图纸洗手池', [basin.at[0] - 1, basin.at[1] - 1, basin.at[0] + 1, basin.at[1] + 1], rig => {
      const item = handWashBasin();
      item.name = columnMount ? '图纸圆形洗手池 · 柱面固定' : '图纸圆形洗手池 · 墙面固定';
      item.userData.fixtureMount = columnMount ? 'column' : 'wall';
      rig.place(item, x, z, yaw, [.56, .45], false);
      rig.basinAudit?.push({ original: basin.at, at: [x, z], yaw, mount: item.userData.fixtureMount });
    });
  }
  for (const bank of floor.basinBanks || []) {
    // Keep all three scrub positions and the original CAD reference. The
    // corridor-side surgery door needs its west foot switch clear of the sink.
    const shift = floor.id !== 2 ? 0 : bank.name === '刷手准备三位刷手池' ? -.40
      : bank.name === 'DSA入口刷手池' ? .12 : 0;
    const x = bank.at[0] + shift;
    rig.signs.reserveLowRoute(x, bank.at[1], bank.width + .10, bank.depth + .12, bank.yaw);
    rig.defer(bank.name, [bank.at[0] - 3, bank.at[1] - 3, bank.at[0] + 3, bank.at[1] + 3], rig => {
      const item = bank.kind === 'trough' ? scrubSink(bank) : vanityBank(bank.width, bank.depth, bank.taps);
      item.name = bank.name;
      item.userData.basinBank = { original: bank.at, at: [x, bank.at[1]], width: bank.width, taps: bank.taps };
      rig.place(item, x, bank.at[1], bank.yaw, [bank.width, bank.depth], false);
    });
  }
}

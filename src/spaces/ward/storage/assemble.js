import layouts from './layouts.json';
import { patientHeadWall } from '../../../scene/spatial/wall-mount.js';
import { headwallFacesWindow } from '../headwall.js';
import { finishEquipment } from '../../../render/geometry/finish-model.js';
import { staffWardrobe } from '../../../models/furniture/storage/staff-wardrobe.js';

export function wardStorageBounds(room) {
  const banks = layouts.filter(layout => layout.room === room);
  return [Math.min(...banks.map(b => b.bounds[0])), Math.min(...banks.map(b => b.bounds[1])),
    Math.max(...banks.map(b => b.bounds[2])), Math.max(...banks.map(b => b.bounds[3]))];
}

export function furnishWardStorage(rig, floor, room) {
  if (floor.id !== 3) return;
  for (const layout of layouts) {
    if (layout.room !== room) continue;
    const [left, north, right, south] = layout.bounds;
    const yaw = layout.degrees * Math.PI / 180;
    const width = (Math.abs(Math.sin(yaw)) > .5 ? south - north : right - left) - .10;
    const depth = .47;
    const wall = patientHeadWall(floor, (left + right) / 2, (north + south) / 2, yaw);
    const height = headwallFacesWindow(floor, wall, width) ? .80 : layout.height ?? 2.20;
    const x = wall.x + Math.sin(yaw) * (depth / 2 + .045);
    const z = wall.z + Math.cos(yaw) * (depth / 2 + .045);
    const item = finishEquipment(staffWardrobe(width, height, depth));
    item.name = `${layout.room}房 · ${height < 1 ? '低位储物柜' : '病房储物衣柜'}`;
    item.userData.wardStorage = { id: layout.id, room: layout.room, bays: layout.bays,
      width, height, depth, wall: [wall.x, wall.z], sourceBounds: layout.bounds };
    if (!rig.place(item, x, z, yaw, [width, depth])) throw new Error('病房CAD柜列无法安装：' + layout.id);
  }
}

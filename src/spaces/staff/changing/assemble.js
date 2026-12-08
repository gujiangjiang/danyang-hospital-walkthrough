import { finishEquipment } from '../../../render/geometry/finish-model.js';
import { span } from '../../../scene/spatial/polygons.js';
import { lockers } from '../../../models/furniture/storage/lockers.js';

// 建筑14 FF-活动家具11584–11621：南、东两排，入口位于西南角。
// 建筑15 FF-活动家具11336–11391 / 11415–11475：女更衣室沿西墙和
// 东北斜墙，男更衣室沿西南斜墙。按实际完成面内退30 mm，柜门朝室内。
// 缩短端部柜宽以避开门扇净空和L形转角，不再围绕房间文字撒放家具。
export const CHANGING_ROOMS = [
  { floor: 1, id: 'ground', name: '更衣室', bounds: [56.53, .76, 59.84, 3.17], rows: [
    { wall: [[57.80, 3.169], [59.28, 3.169]], normal: [0, -1], count: 4 },
    { wall: [[59.84, 1.15], [59.84, 2.75]], normal: [-1, 0], count: 4 },
  ] },
  { floor: 2, id: 'women', name: '女更衣室', bounds: [47.83, 16.077, 53.671, 22.61], rows: [
    { wall: [[47.83, 17.72], [47.83, 22.28]], normal: [1, 0], count: 12 },
    { wall: [[51.57, 16.155], [53.59, 18.179]], normal: [-Math.SQRT1_2, Math.SQRT1_2], count: 8 },
  ] },
  { floor: 2, id: 'men', name: '男更衣室', bounds: [51.715, 13.875, 55.917, 18.075], rows: [
    { wall: [[52.36, 16.5804], [53.77, 17.9891]], normal: [Math.SQRT1_2, -Math.SQRT1_2], count: 5 },
  ] },
];

export function furnishChangingRooms(rig, floor) {
  for (const room of CHANGING_ROOMS.filter(room => room.floor === floor.id)) {
    rig.defer(room.name, room.bounds, rig => {
      for (const [index, row] of room.rows.entries()) {
        const edge = span(...row.wall), yaw = Math.atan2(...row.normal);
        const cabinet = lockers(row.count);
        cabinet.scale.x = edge.length / (row.count * .42);
        cabinet.name = `${room.name} · 沿墙更衣柜${index + 1}`;
        cabinet.userData.changingLocker = { id: room.id, row: index, compartments: row.count };
        const x = edge.x + row.normal[0] * .28, z = edge.z + row.normal[1] * .28;
        if (!rig.place(finishEquipment(cabinet), x, z, yaw, [edge.length, .50]))
          throw new Error('更衣柜无法沿原图墙面安装：' + cabinet.name);
      }
    });
  }
}

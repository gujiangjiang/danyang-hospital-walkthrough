import { inPolygon } from '../../scene/spatial/polygons.js';

// 建筑14: FMZ1323 joins the rescue hall to the staff corridor serving 库房、
// UPS and 医务人员休息室; M1523 is the west entry from the emergency core;
// FMZ1823 is the north CT/DR corridor threshold, beside the 设备/存放 label.
// Several labels share the open hall polygon, so nearest text is ambiguous.
export function resuscitationEntrances(floor, edge) {
  if (floor.id !== 1) return [];
  const entry = [
    { at: [27.241, 16.06], titles: ['抢救大厅', '医护工作区'] },
    { at: [10.791, 15.439], titles: ['抢救大厅', '急诊交通核'] },
    { at: [22.0895, 9.9], titles: ['CT／DR通道', '抢救大厅'] },
  ].find(({ at: [x, z] }) => Math.hypot(edge.x - x, edge.z - z) < .02);
  if (!entry) return [];
  return [-1, 1].map((outward, i) => {
    const poly = floor.rooms.find(poly => inPolygon(poly,
      edge.x + edge.dz * outward * .6, edge.z - edge.dx * outward * .6));
    return { room: { name: entry.titles[i], kind: 'circulation', poly }, title: entry.titles[i], outward };
  });
}

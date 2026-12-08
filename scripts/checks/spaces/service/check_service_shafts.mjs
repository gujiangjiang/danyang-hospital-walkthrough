export function checkServiceShafts(h, THREE, inPolygon, shaftAtDoor) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const result = { shafts: 0, pipeShafts: 0, electricShafts: 0, doors: 0, trunks: 0, branches: 0, doorModes: 0 };
  for (const world of h.built) {
    const rooms = world.floor.districts.filter(r => r.kind === 'shaft');
    const required = world.floor.labels.filter(([name]) => ['设井', '井', '电井', '弱电'].includes(name));
    assert(rooms.length === required.length, '所有原图井室标签必须映射为竖井');
    const installed = [];
    world.group.traverse(o => { if (o.userData.serviceShaft) installed.push(o.userData.serviceShaft); });
    assert(installed.length === rooms.length, '井室设施不应遗漏或重复');
    for (const room of rooms) {
      const audit = installed.find(a => Math.hypot(a.anchor[0] - room.x, a.anchor[1] - room.z) < .001);
      assert(audit && audit.trunks.length >= 3 && audit.branches.length >= 3, '井室缺少竖向主干或本层分支');
      assert(audit.electric === /电/.test(room.sourceLabel), '管道井与电气井必须分别建模');
      for (const t of audit.trunks) {
        assert(t.low < .03 && t.high > 4.47, '主干必须贯穿整层层高');
        for (let i = 0; i < 12; i++) assert(inPolygon(room.poly,
          t.x + Math.cos(i * Math.PI / 6) * t.radius, t.z + Math.sin(i * Math.PI / 6) * t.radius), '主管越过井壁');
      }
      for (const b of audit.branches) {
        assert(b.a[1] === b.b[1] && b.a[1] > 2.3, '本层分支须水平且高于检修口');
        assert(b.radius < Math.max(...audit.trunks.map(t => t.radius)), '分支管径应小于主干');
      }
      result.shafts++; result[audit.electric ? 'electricShafts' : 'pipeShafts']++;
      result.trunks += audit.trunks.length; result.branches += audit.branches.length;
    }
    for (const item of world.floor.doors) {
      const matched = shaftAtDoor(world.floor, item);
      if (!matched) continue;
      const x = (item.a[0] + item.b[0]) / 2, z = (item.a[1] + item.b[1]) / 2;
      let node;
      world.group.traverse(o => { if (o.name === `${matched.room.name} · shaft 门`
        && Math.hypot(o.position.x - x, o.position.z - z) < .001) node = o; });
      assert(node, '原井门洞必须使用专用检修门');
      let glass = 0, leaves = 0;
      node.traverse(o => { if (o.userData.doorGlass) glass++; if (o.userData.shaftDoor) leaves++; });
      assert(!glass && leaves === (item.pair ? 2 : 1), '专用井门禁止带观察玻璃，保留原单双扇');
      const door = world.doors.find(d => Math.hypot(d.x - x, d.z - z) < .001);
      for (const mode of ['manual', 'auto']) {
        door.hold = 0; door.update(10, null, 'manual');
        if (mode === 'manual') door.activate();
        door.update(1, { x, z }, mode);
        assert(door.open === 1, '检修门原交互失效：' + mode);
        door.hold = 0; door.update(10, null, 'manual'); result.doorModes++;
      }
      result.doors++;
    }
  }
  assert(result.shafts > 15 && result.doors >= result.shafts - 1, '全楼井室覆盖不足');
  return result;
}

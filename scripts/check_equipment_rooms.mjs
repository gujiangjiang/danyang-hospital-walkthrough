export function checkEquipmentRooms(h, THREE, inPolygon, updateEquipmentRooms) {
  const assert = (ok, text) => { if (!ok) throw new Error(text); };
  const result = { rooms: 0, units: 0, network: 0, server: 0, ups: 0, battery: 0, fresh: 0, exhaust: 0, hvac: 0, lamps: 0, changedLamps: 0 };
  for (const world of h.built) {
    let audits;
    world.group.traverse(o => { if (o.userData.equipmentRooms) audits = o.userData.equipmentRooms; });
    const cells = new Set(world.floor.districts.filter(r => r.kind === 'plant' && r.poly).map(r => r.poly));
    assert(audits?.length === cells.size, '机房布置未覆盖所有原图单元');
    for (const audit of audits) {
      assert(!audit.missing.length, '机房设备布置失败：' + audit.names + ' / ' + audit.missing);
      const room = world.floor.districts.find(r => r.poly && inPolygon(r.poly, ...audit.anchor));
      assert(audit.units.length, '机房为空：' + audit.names);
      for (const unit of audit.units) {
        let installed;
        world.group.traverse(o => { if (o.userData.machine?.type === unit.type
          && Math.hypot(o.position.x - unit.x, o.position.z - unit.z) < .001) installed = o; });
        assert(installed, '缺少实际机房模型：' + unit.name);
        assert(world.collision.clear(...unit.front, .40, false), '机柜正面0.80米维护空间受阻：' + unit.name);
        const bounds = new THREE.Box3().setFromObject(installed);
        for (const x of [bounds.min.x, bounds.max.x]) for (const z of [bounds.min.z, bounds.max.z])
          assert(inPolygon(room.poly, x, z), '设备或管线越过机房边界：' + unit.name);
        if (['fresh', 'exhaust', 'hvac'].includes(unit.type)) assert(installed.userData.machine.ductHigh > world.floor.ceiling - .3,
          '风机必须带连接上部的风管');
        result.units++; if (unit.type in result) result[unit.type]++;
      }
      result.rooms++;
    }
    const lamps = [];
    world.group.traverse(o => { if (o.userData.networkLED) lamps.push(o); });
    updateEquipmentRooms(world, .13);
    const before = lamps.map(o => o.material.color.getHex());
    updateEquipmentRooms(world, .57);
    const changed = lamps.filter((o, i) => o.material.color.getHex() !== before[i]).length;
    assert(lamps.length >= 60 && changed >= 20, '网口与服务器状态灯必须真实随时间闪烁');
    result.lamps += lamps.length; result.changedLamps += changed;
  }
  assert(result.network === 3 && result.server === 3 && result.ups === 4 && result.battery === 4
    && result.fresh >= 5 && result.exhaust >= 2 && result.hvac >= 1, '机房设备类型覆盖不足');
  return result;
}

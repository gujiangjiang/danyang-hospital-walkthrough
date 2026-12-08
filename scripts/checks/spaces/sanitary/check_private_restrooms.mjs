export function checkPrivateRestrooms(h, THREE, layouts, inPolygon) {
  const assert = (ok, text) => { if (!ok) throw new Error(text); };
  const result = { rooms: 0, seated: 0, squat: 0, boundSamples: 0, retainedWardBasins: 0 };
  for (const layout of layouts) {
    const world = h.built[layout.floor - 1];
    world.group.updateMatrixWorld(true);
    const rooms = world.floor.districts.filter(r => r.privateRestroom === layout.id);
    assert(rooms.length === 1 && rooms[0].poly, '独立厕位缺少原图房间：' + layout.id);
    const installed = [];
    world.group.traverse(o => { if (o.userData.privateRestroom?.id === layout.id) installed.push(o); });
    assert(installed.length === 1, '独立厕位缺失或重复：' + layout.id);
    const item = installed[0], [x, z] = layout.toilet.at;
    assert(Math.hypot(item.position.x - x, item.position.z - z) < .001
      && Math.abs(item.rotation.y - layout.toilet.degrees * Math.PI / 180) < .001, '厕位偏离CAD位置或朝向');
    const bounds = new THREE.Box3().setFromObject(item);
    if (layout.id.startsWith('ward-duty-')) {
      const basins = world.floor.washbasins.filter(b => inPolygon(rooms[0].poly, ...b.at));
      assert(basins.length === 1, '值班房独立卫生间须保留一件原CAD洗手盆');
      result.retainedWardBasins++;
    }
    for (const a of [bounds.min.x, bounds.max.x]) for (const b of [bounds.min.z, bounds.max.z]) {
      assert(inPolygon(rooms[0].poly, a, b), '整件洁具越过隔断边界：' + layout.id); result.boundSamples++;
    }
    const audits = [];
    world.group.traverse(o => audits.push(...o.userData.privateRestrooms || []));
    const audit = audits.find(r => r.id === layout.id);
    assert(audit?.placed, '独立厕位被门洞或墙体检查拒绝：' + layout.id);
    result.rooms++; result[layout.toilet.kind]++;
  }
  return result;
}

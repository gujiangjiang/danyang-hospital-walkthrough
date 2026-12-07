export async function checkWardStorage(h) {
  const T = await import('/node_modules/three/build/three.module.js');
  const { inPolygon, rectangle } = await import('/src/geometry.js');
  const { blocksOpening, openingClearances } = await import('/src/clearance.js');
  const layouts = (await import('/src/ward-storage.json')).default;
  const assert = (ok, text) => { if (!ok) throw Error(text); };
  const world = h.built[2], cabinets = [], heads = [], beds = [];
  world.group.updateMatrixWorld(true);
  world.group.traverse(o => {
    if (o.userData.wardStorage) cabinets.push(o);
    if (o.userData.bedHeadwall) heads.push(o);
    if (o.userData.patientBed) beds.push(o);
  });
  const result = { banks: 0, bays: 0, rooms: 0, lowBanks: 0, boundarySamples: 0, wallSamples: 0, fronts: 0 };
  assert(cabinets.length === layouts.length, '原图病房柜列缺失或重复');
  for (const layout of layouts) {
    const bank = cabinets.filter(o => o.userData.wardStorage.id === layout.id);
    assert(bank.length === 1, '柜列编号不唯一：' + layout.id);
    const item = bank[0], d = item.userData.wardStorage, n = item.getWorldDirection(new T.Vector3());
    const box = new T.Box3().setFromObject(item);
    assert(!blocksOpening(rectangle(item.position.x, item.position.z, d.width, d.depth, item.rotation.y), openingClearances(world.floor)),
      '柜列侵入原图入口或门扇：' + layout.id);
    const poly = world.floor.rooms.find(poly => inPolygon(poly, item.position.x, item.position.z));
    for (const x of [box.min.x, box.max.x]) for (const z of [box.min.z, box.max.z]) {
      assert(poly && inPolygon(poly, x, z), '柜列越过原图房间边界：' + layout.id); result.boundarySamples++;
    }
    for (const t of [-.46, 0, .46]) {
      const x = d.wall[0] + Math.cos(item.rotation.y) * d.width * t - n.x * .012;
      const z = d.wall[1] - Math.sin(item.rotation.y) * d.width * t - n.z * .012;
      assert([...world.floor.walls, ...world.floor.columns].some(poly => inPolygon(poly, x, z)), '柜列背部没有实墙：' + layout.id);
      result.wallSamples++;
    }
    for (const other of [...heads, ...beds, ...cabinets.filter(o => o !== item)]) other.traverse(mesh => {
      if (mesh.isMesh) assert(!new T.Box3().setFromObject(mesh).intersectsBox(box), '柜列与床体、设备带或其他柜子相交：' + layout.id);
    });
    const front = item.position.clone().addScaledVector(n, .64);
    assert(world.collision.clear(front.x, front.z, .235, false), '柜子正面缺少使用空间：' + layout.id); result.fronts++;
    assert(item.userData.staffWardrobe && Math.ceil(d.width / .58) === layout.bays, '柜门数量未匹配CAD柜格：' + layout.id);
    result.banks++; result.bays += d.bays; if (d.height < 1) result.lowBanks++;
  }
  result.rooms = new Set(cabinets.map(o => o.userData.wardStorage.room)).size;
  assert(result.rooms === 18 && result.banks === 19 && result.bays === 46, '病房柜列总量错误');
  return result;
}

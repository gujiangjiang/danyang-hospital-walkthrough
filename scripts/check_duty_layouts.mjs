export function checkDutyLayouts(h, THREE, layouts, inPolygon) {
  const assert = (ok, text) => { if (!ok) throw new Error(text); };
  const result = { rooms: 0, beds: 0, desks: 0, wardrobes: 0, bedside: 0, reachableBeds: 0 };
  for (const layout of layouts) {
    const world = h.built[layout.floor - 1], root = world.group;
    const room = world.floor.districts.find(r => r.kind === 'duty' && r.poly && inPolygon(r.poly, ...layout.anchor));
    assert(room, '缺少原图值班房：' + layout.name);
    const installed = [];
    root.traverse(o => { if (o.userData.reviewedDuty?.id === layout.id) installed.push(o); });
    const items = installed.filter(o => o.userData.reviewedDuty.role === 'bed');
    const cabinet = installed.find(o => o.userData.reviewedDuty.role === 'wardrobe');
    assert(items.length === layout.beds.length && cabinet, '值班床/衣柜缺失：' + layout.id);
    const bedside = installed.filter(o => o.userData.reviewedDuty.role === 'bedside');
    assert(bedside.length === (layout.bedside ? 1 : 0), '床边柜缺失或重复：' + layout.id);
    for (const item of [...items, cabinet, ...bedside]) {
      const bounds = new THREE.Box3().setFromObject(item);
      for (const x of [bounds.min.x, bounds.max.x]) for (const z of [bounds.min.z, bounds.max.z])
        assert(inPolygon(room.poly, x, z), '整件床柜越过原房间边界：' + item.name);
    }
    if (layout.desk) {
      assert(root.getObjectByName(`${layout.name} · 床尾电脑桌`)?.children.some(o => o.userData.desktopComputer),
        '电脑桌缺失：' + layout.name);
      assert(root.getObjectByName(`${layout.name} · 电脑椅`), '电脑椅缺失：' + layout.name);
      result.desks++;
    }
    if (layout.id.startsWith('ward-duty-')) {
      assert(room.name === '值班室', '病房值班室显示名称错误');
      const computers = [];
      root.traverse(o => { if (o.userData.desktopComputer && inPolygon(room.poly, o.getWorldPosition(new THREE.Vector3()).x,
        o.getWorldPosition(new THREE.Vector3()).z)) computers.push(o); });
      assert(!computers.length, '病房值班房不应保留图外电脑桌');
    }
    for (const [i, bed] of items.entries()) {
      const [x, z, degrees] = layout.beds[i];
      assert(bed.userData.staffBed.domestic && Math.hypot(bed.position.x - x, bed.position.z - z) < .001
        && Math.abs(bed.rotation.y - degrees * Math.PI / 180) < .001, '床位未按CAD定位：' + layout.name);
    }
    // Connected standing space from the entrance-side room area to every bed.
    // Small original rooms are checked with the actual player radius, rather
    // than claiming wheelchair clearance that their CAD width cannot provide.
    const ring = room.poly[0], xs = ring.map(p => p[0]), zs = ring.map(p => p[1]);
    const left = Math.min(...xs), north = Math.min(...zs), step = .09;
    const nx = Math.ceil((Math.max(...xs) - left) / step), nz = Math.ceil((Math.max(...zs) - north) / step);
    const cells = new Map();
    for (let ix = 0; ix <= nx; ix++) for (let iz = 0; iz <= nz; iz++) {
      const x = left + ix * step, z = north + iz * step;
      if (inPolygon(room.poly, x, z) && world.collision.clear(x, z, .235, false)) cells.set(`${ix},${iz}`, { ix, iz, x, z });
    }
    const doors = world.floor.doors.map(d => ({ x: (d.a[0] + d.b[0]) / 2, z: (d.a[1] + d.b[1]) / 2 }));
    const candidates = [...cells.values()].filter(c => doors.some(d => Math.hypot(d.x - c.x, d.z - c.z) < .75));
    assert(candidates.length, '入口缺少可站立空间：' + layout.name);
    const seen = new Set(), queue = [candidates[0]];
    for (let index = 0; index < queue.length; index++) {
      const c = queue[index], key = `${c.ix},${c.iz}`;
      if (seen.has(key)) continue;
      seen.add(key);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = cells.get(`${c.ix + dx},${c.iz + dz}`);
        if (n && !seen.has(`${n.ix},${n.iz}`)) queue.push(n);
      }
    }
    for (const bed of items) {
      const bounds = new THREE.Box3().setFromObject(bed);
      const reachable = [...seen].some(key => {
        const c = cells.get(key), x = Math.max(bounds.min.x, Math.min(bounds.max.x, c.x));
        const z = Math.max(bounds.min.z, Math.min(bounds.max.z, c.z));
        return Math.hypot(c.x - x, c.z - z) < .42;
      });
      assert(reachable, '入口到床边的行走路径受阻：' + layout.name); result.reachableBeds++;
    }
    result.rooms++; result.beds += items.length; result.wardrobes++; result.bedside += bedside.length;
  }
  return result;
}

// Check the installed furniture against independent CAD room boundaries and
// continuous routes, including the opened internal cubicle leaves.
export function checkSuiteSupport(h, THREE, inPolygon) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const world = h.built[1], { floor, group, collision } = world;
  const items = [], partitions = [], signs = [];
  group.updateMatrixWorld(true);
  group.traverse(o => {
    if (o.userData.dsaSupport) items.push(o);
    if (o.userData.dsaBathroomPartition) partitions.push(o);
    if (o.userData.suiteRoomEntrance) signs.push(o);
  });
  assert(signs.length === 7, '二层七处配套用房入口门牌须完整保留');
  const results = { beds: 0, metalLockers: 0, partitions: partitions.length, routes: 0, samples: 0, signs: signs.length };
  for (const [id, anchor, south] of [['north', [25.29, 30.709], 32.072], ['south', [25.29, 33.152], 34.472]]) {
    const room = floor.districts.find(r => r.poly && r.sourceLabel === '更值' && inPolygon(r.poly, ...anchor));
    const furniture = items.filter(o => o.userData.dsaSupport.id === id);
    const bed = furniture.find(o => o.userData.dsaSupport.role === 'bed');
    const cabinet = furniture.find(o => o.userData.dsaSupport.role === 'lockers');
    assert(furniture.length === 2 && bed && cabinet && cabinet.userData.dsaSupport.compartments === 4,
      '每间DSA更值须恰有一张普通床和一排四格金属更衣柜');
    assert(room.name === '值班室/更衣室' && bed.userData.staffBed.domestic, 'DSA值班名称或床类型错误');
    assert(bed.getWorldDirection(new THREE.Vector3()).x > .999, 'DSA床头须朝西');
    for (const object of furniture) {
      const bounds = new THREE.Box3().setFromObject(object);
      assert(Math.abs(bounds.min.y - floor.y) < .002, '值班床柜须接地');
      for (const x of [bounds.min.x, bounds.max.x]) for (const z of [bounds.min.z, bounds.max.z])
        assert(inPolygon(room.poly, x, z), 'DSA床柜越过CAD房间边界：' + object.name);
      assert(south - bounds.max.z > .005 && south - bounds.max.z < .08, 'DSA床柜须沿南墙布置');
    }
    assert(!new THREE.Box3().setFromObject(bed).intersectsBox(new THREE.Box3().setFromObject(cabinet)), 'DSA床柜重叠');
    results.beds++; results.metalLockers++;
  }
  assert(partitions.length === 9 && partitions.filter(o => o.userData.dsaBathroomPartition.door).length === 4,
    'DSA卫浴应有两间隔间及两组敞开双扇门');
  assert(items.filter(o => o.userData.dsaSupport.role === 'shower').length === 1
    && items.filter(o => o.userData.dsaSupport.role === 'toilet').length === 1, 'DSA淋浴或坐便器缺失');
  const basin = floor.washbasins.find(b => b.at[0] > 23 && b.at[0] < 24 && b.at[1] > 36);
  assert(basin && Math.hypot(basin.at[0] - 23.783, basin.at[1] - 36.857) < .002, '卫浴原洗手盆不可移动或重复');
  const routes = [
    [[22.8, 30.5515], [24.3, 30.5515], [26.8, 30.65], [26.8, 30.90]],
    [[22.8, 32.9355], [24.3, 32.9355], [26.8, 33.05], [26.8, 33.30]],
    [[22.8, 35.399], [24.3, 35.399], [24.3, 36.30], [24.3, 36.55]],
    [[24.3, 35.399], [25.53, 35.399], [25.53, 36.70]],
    [[24.3, 35.399], [26.832, 35.399], [26.832, 36.30]],
  ];
  const doors = world.doors.filter(d => Math.abs(d.x - 23.4) < .01 && d.z > 30 && d.z < 36);
  assert(doors.length === 3, 'DSA三处原入口须保留');
  try {
    for (const d of doors) { d.activate(); d.update(1, null, 'manual'); }
    for (const route of routes) {
      for (let i = 1; i < route.length; i++) {
        const [x, z] = route[i - 1], [a, b] = route[i];
        const steps = Math.ceil(Math.hypot(a - x, b - z) / .035);
        for (let j = 0; j <= steps; j++) {
          const px = x + (a - x) * j / steps, pz = z + (b - z) * j / steps;
          assert(collision.clear(px, pz, .235), `DSA床边或卫浴路径受阻：${px},${pz}`); results.samples++;
        }
      }
      results.routes++;
    }
  } finally { for (const d of doors) { d.hold = 0; d.update(10, null, 'manual'); } }
  return results;
}

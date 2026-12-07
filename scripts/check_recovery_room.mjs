export function checkRecoveryRoom(h, THREE, inPolygon) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const world = h.built[1], { floor, group, collision } = world;
  const room = floor.districts.find(r => r.name === '恢复区');
  const talk = floor.districts.find(r => r.sourceLabel === '谈话');
  const furniture = [], stools = [];
  group.updateMatrixWorld(true);
  group.traverse(o => {
    if (o.userData.recovery) furniture.push(o);
    if (o.name === '谈话间 · 圆凳') stools.push(o);
  });
  const beds = furniture.filter(o => o.userData.recovery.role === 'bed');
  const arms = furniture.filter(o => o.userData.recovery.role === 'monitor');
  assert(beds.length === 4 && arms.length === 4, '恢复区须有四床及四套简易吊臂监护');
  const result = { beds: beds.length, monitors: arms.length, gasTerminals: 0, returnedSeats: stools.length, screenRays: 0, samples: 0 };
  for (const object of furniture) {
    const bounds = new THREE.Box3().setFromObject(object);
    for (const x of [bounds.min.x, bounds.max.x]) for (const z of [bounds.min.z, bounds.max.z])
      assert(inPolygon(room.poly, x, z), '恢复区设备越过原墙柱边界：' + object.name);
  }
  for (const bed of beds) {
    const bounds = new THREE.Box3().setFromObject(bed);
    assert(bed.getWorldDirection(new THREE.Vector3()).z < -.999, '恢复床床头须朝南');
    assert(bounds.max.z > 39.34 && bounds.max.z < 39.40, '恢复床须沿南墙排列');
    assert(Math.abs(bounds.min.y - floor.y) < .005, '恢复病床脚轮须接地');
  }
  for (const arm of arms) {
    let gas;
    arm.traverse(o => { if (o.userData.pendantGas) gas = o; });
    assert(gas?.userData.pendantGas.gases.includes('O₂'), '恢复区供氧必须集成在吊臂上');
    result.gasTerminals++;
    const bounds = new THREE.Box3().setFromObject(arm);
    assert(Math.abs(bounds.max.y - floor.y - floor.ceiling) < .002, '监护吊臂必须接吊顶');
    let face;
    arm.traverse(o => { if (o.isMesh && o.geometry.type === 'PlaneGeometry' && o.material.map) face = o; });
    assert(face, '恢复区缺少实际监护屏面');
    assert(face.getWorldDirection(new THREE.Vector3()).z < -.999, '监护屏须朝向北侧医护通路');
    for (const dx of [-.07, 0, .07]) {
      const target = face.localToWorld(new THREE.Vector3(dx, 0, 0));
      const normal = face.getWorldDirection(new THREE.Vector3());
      const hit = new THREE.Raycaster(target.clone().addScaledVector(normal, .50), normal.negate(), 0, .51)
        .intersectObject(group, true)[0];
      assert(hit?.object === face, '恢复监护屏被设备外壳遮挡'); result.screenRays++;
    }
  }
  assert(stools.length === 4 && group.getObjectByName('谈话间 · 洽谈桌'), '谈话桌与四个圆凳须恢复');
  for (const stool of stools) {
    const bounds = new THREE.Box3().setFromObject(stool);
    for (const x of [bounds.min.x, bounds.max.x]) for (const z of [bounds.min.z, bounds.max.z])
      assert(inPolygon(talk.poly, x, z) && !inPolygon(room.poly, x, z), '谈话间座椅不可越墙进入恢复区');
  }
  assert(!group.getObjectByName('谈话间 · 室内陈设'), '旧自动布置的越墙椅子仍存在');
  const doors = world.doors.filter(d => Math.hypot(d.x - 4.9405, d.z - 35.399) < .01
    || Math.hypot(d.x - 5.891, d.z - 38.574) < .01);
  assert(doors.length === 2, '恢复区两个入口须保留');
  const routes = [
    [[4.9405, 34.80], [4.9405, 36.30], [-.70, 36.30], [-.70, 36.89]],
    [[6.30, 38.574], [5.30, 38.574], [5.30, 36.30]],
    ...[.142, 1.784, 3.384, 5.30].map(x => [[4.9405, 36.30], [x, 36.30], [x, 37.95]]),
  ];
  try {
    for (const d of doors) { d.activate(); d.update(1, null, 'manual'); }
    for (const route of routes) for (let i = 1; i < route.length; i++) {
      const [x, z] = route[i - 1], [a, b] = route[i], steps = Math.ceil(Math.hypot(a - x, b - z) / .035);
      for (let j = 0; j <= steps; j++) {
        const px = x + (a - x) * j / steps, pz = z + (b - z) * j / steps;
        assert(collision.clear(px, pz, .235), `恢复区入口或床边通路受阻：${px},${pz}`); result.samples++;
      }
    }
  } finally { for (const d of doors) { d.hold = 0; d.update(10, null, 'manual'); } }
  return result;
}

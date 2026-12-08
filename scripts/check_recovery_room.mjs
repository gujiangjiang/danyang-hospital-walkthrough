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
    if (o.userData.ceilingAttachment === 'curtain') {
      const { x, z } = o.getWorldPosition(new THREE.Vector3());
      assert(!inPolygon(room.poly, x, z), '恢复区输液轨不能附带隔帘');
    }
  });
  const beds = furniture.filter(o => o.userData.recovery.role === 'bed');
  const pendants = furniture.filter(o => o.userData.recovery.role === 'pendant');
  const tracks = furniture.filter(o => o.userData.recovery.role === 'iv');
  assert(beds.length === 4 && pendants.length === 4 && tracks.length === 4, '恢复区须有四床、四套双吊臂和四条输液轨');
  const result = { beds: beds.length, pendants: pendants.length, monitors: 0, ventilators: 0, tracks: tracks.length,
    gasTerminals: 0, returnedSeats: stools.length, screenRays: 0, samples: 0 };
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
    const { number } = bed.userData.recovery;
    const pendant = pendants.find(o => o.userData.recovery.number === number);
    const track = tracks.find(o => o.userData.recovery.number === number);
    assert(pendant && track, '恢复区每床须独立配置双吊臂及输液轨');
    const arms = pendant.children.filter(o => o.userData.recoveryArm);
    assert(arms.length === 2, '恢复区一个顶座应分出两条短臂');
    const pendantBounds = new THREE.Box3().setFromObject(pendant), trackBounds = new THREE.Box3().setFromObject(track);
    for (const b of [pendantBounds, trackBounds])
      assert(Math.abs(b.max.y - floor.y - floor.ceiling) < .002, '恢复区吊臂与输液轨均须接吊顶');
    assert(pendantBounds.max.x - pendantBounds.min.x < 1.4, '恢复区双吊臂应保持紧凑');

    const trolley = track.children.find(o => o.userData.ivTrackTrolley);
    let hooks = 0;
    trolley?.traverse(o => { if (o.userData.ivHook) hooks++; });
    assert(hooks === 4 && trolley.userData.ivBag && trackBounds.min.y > floor.y + 1.75,
      '输液轨须带滑车、四钩、输液袋且不占用地面');

    const ventilator = arms.find(o => o.userData.recoveryArm === '呼吸机短臂');
    const monitor = arms.find(o => o.userData.recoveryArm === '监护仪短臂');
    let gas;
    ventilator?.traverse(o => { if (o.userData.pendantGas) gas = o; });
    assert(gas?.userData.pendantGas.gases.includes('O₂'), '恢复区供氧必须集成在呼吸机吊臂上');
    result.gasTerminals++;
    for (const [arm, side] of [[ventilator, 1], [monitor, -1]]) {
      let face;
      arm?.traverse(o => { if (o.isMesh && o.geometry.type === 'PlaneGeometry' && o.material.map) face = o; });
      assert(face && (face.getWorldPosition(new THREE.Vector3()).x - bed.position.x) * side > .3,
        '从床尾看应是左侧呼吸机、右侧监护仪');
      assert(face.getWorldDirection(new THREE.Vector3()).z < -.999, '呼吸机和监护屏须朝向北侧医护通路');
      for (const dx of [-.07, 0, .07]) {
        const target = face.localToWorld(new THREE.Vector3(dx, 0, 0));
        const normal = face.getWorldDirection(new THREE.Vector3());
        const hit = new THREE.Raycaster(target.clone().addScaledVector(normal, .38), normal.negate(), 0, .39)
          .intersectObject(group, true).find(hit => !hit.object.material.transparent);
        assert(hit?.object === face, '恢复区设备外壳遮挡屏面：' + arm.name); result.screenRays++;
      }
      if (side > 0) result.ventilators++;
      else result.monitors++;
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

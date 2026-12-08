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
    if (o.userData.bedsideCabinet) {
      const { x, z } = o.getWorldPosition(new THREE.Vector3());
      assert(!inPolygon(room.poly, x, z), '恢复区用吊臂下层置物台，不应放床头柜');
    }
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
    pumps: 0, trays: 0, gasTerminals: 0, portRays: 0, returnedSeats: stools.length, screenRays: 0, samples: 0 };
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
    assert(arms.length === 2 && arms.some(arm => arm.position.x < 0) && arms.some(arm => arm.position.x > 0),
      '恢复区一个顶座应向左、右各分出一条短臂');
    const pendantBounds = new THREE.Box3().setFromObject(pendant), trackBounds = new THREE.Box3().setFromObject(track);
    for (const b of [pendantBounds, trackBounds])
      assert(Math.abs(b.max.y - floor.y - floor.ceiling) < .002, '恢复区吊臂与输液轨均须接吊顶');
    assert(pendantBounds.max.x - pendantBounds.min.x < 1.4, '恢复区双吊臂应保持紧凑');

    const trolley = track.children.find(o => o.userData.ivTrackTrolley);
    let hooks = 0;
    trolley?.traverse(o => { if (o.userData.ivHook) hooks++; });
    assert(hooks === 4 && trolley.userData.ivBag && trackBounds.min.y > floor.y + 1.75,
      '输液轨须带滑车、四钩、输液袋且不占用地面');

    for (const arm of arms) {
      const left = arm.position.x < 0;
      const layout = left ? ['输液泵', '呼吸机'] : [null, '监护仪'];
      const columns = arm.children.filter(o => o.userData.pendantServiceColumn);
      assert(columns.length === 1, '恢复区每侧短臂须为单根接口立柱');
      const column = columns[0], columnBounds = new THREE.Box3().setFromObject(column);
      const ports = column.children.filter(o => o.userData.medicalOutlet);
      const kinds = new Set(ports.map(o => o.userData.medicalOutlet));
      assert(new Set(ports.map(o => o.rotation.y)).size === 3
        && ['oxygen', 'suction', 'air', 'power'].every(kind => kinds.has(kind)), '气电接口须分布在立柱三面');
      for (const port of ports) {
        const point = port.getWorldPosition(new THREE.Vector3()), normal = port.getWorldDirection(new THREE.Vector3());
        const hit = new THREE.Raycaster(point.clone().addScaledVector(normal, .025), normal.clone().negate(), 0, .026)
          .intersectObject(arm, true)[0];
        const depth = hit?.point.clone().sub(point).dot(normal);
        assert(depth > .004 && depth < .016, '恢复区接口须贴在立柱且无遮挡：' + port.name);
        result.portRays++;
      }
      result.gasTerminals++;

      const trays = arm.children.filter(o => o.userData.pendantTray).sort((a, b) => a.position.y - b.position.y);
      assert(trays.length === 2, '恢复区两侧各须有两层托盘');
      for (const [i, tray] of trays.entries()) {
        const objects = tray.children.filter(o => o.isGroup);
        assert(layout[i] ? objects.length === 1 && objects[0].name === layout[i] : objects.length === 0,
          '恢复设备须放在指定托盘，右侧下层须留空');
        assert(new THREE.Box3().setFromObject(tray).intersectsBox(columnBounds), '两层托盘均须固定于立柱');
        const deckY = tray.getWorldPosition(new THREE.Vector3()).y;
        for (const x of [-.12, 0, .12]) {
          const above = tray.localToWorld(new THREE.Vector3(x, .012, 0));
          const hit = new THREE.Raycaster(above, new THREE.Vector3(0, -1, 0), 0, .03)
            .intersectObjects(tray.children.filter(o => o.isMesh))[0];
          assert(hit && Math.abs(deckY - hit.point.y) < .001, '恢复区托盘须有连续台面');
        }
        result.trays++;
        const device = objects[0];
        if (!device) continue;
        const deviceBounds = new THREE.Box3().setFromObject(device);
        assert(Math.abs(deviceBounds.min.y - deckY) < .001 && device.children.every(o =>
          o.geometry?.type !== 'TubeGeometry' && !o.material?.transparent), '设备须直接放在托盘，机身不得带外露管线');

        const face = device.children.find(o => o.geometry?.type === 'PlaneGeometry' && o.material.map);
        assert(face && face.getWorldDirection(new THREE.Vector3()).z < -.999
          && (face.getWorldPosition(new THREE.Vector3()).x - bed.position.x) * (left ? 1 : -1) > .3,
          '呼吸机、输液泵与监护仪的屏幕须位于对应床侧，并朝向床尾通路');
        const sample = face.geometry.parameters.width / 3;
        for (const dx of [-sample, 0, sample]) {
          const target = face.localToWorld(new THREE.Vector3(dx, 0, 0));
          const normal = face.getWorldDirection(new THREE.Vector3());
          const hit = new THREE.Raycaster(target.clone().addScaledVector(normal, .38), normal.negate(), 0, .39)
            .intersectObject(group, true).find(hit => !hit.object.material.transparent);
          assert(hit?.object === face, '恢复区设备外壳遮挡屏面：' + device.name); result.screenRays++;
        }
        if (device.name === '呼吸机') result.ventilators++;
        else if (device.name === '输液泵') result.pumps++;
        else result.monitors++;
      }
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

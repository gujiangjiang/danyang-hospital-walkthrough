// Actual scene checks: notes must not create rooms, and neither furnishings
// nor the C-arm may obstruct the route between the original CAD doorways.
export function checkDsaSuite(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const b = h.built[1], equipment = new Map(), beams = {}, displays = [];
  assert(!b.floor.districts.some(r => r.name === '铅防护'), '铅防护是图纸说明，不能生成更衣室及门内家具');
  const dsa = b.floor.districts.find(r => r.name === 'DSA');
  assert(dsa?.poly, 'DSA须保留原图房间边界');
  b.group.traverse(o => {
    if (o.userData.dsaEquipment) equipment.set(o.userData.dsaEquipment, o);
    if (o.userData.dsaBeam) beams[o.userData.dsaBeam] = o;
    if (o.userData.dsaDisplay) displays.push(o);
    assert(!/铅防护 · 室内陈设/.test(o.name), '不能在铅防护说明处自动摆衣柜或长椅');
  });
  for (const name of ['碳纤维悬浮检查床', '吊装C臂', '悬吊影像屏', '悬吊辐射防护', '双筒高压注射器',
    '床头麻醉监护', '无菌器械推车', '靠墙耗材低柜', '控制室双屏操作台', '控制室座椅'])
    assert(equipment.has(name), 'DSA缺少功能设备：' + name);
  const doors = b.doors.filter(d => (Math.hypot(d.x - 15.949, d.z - 35.399) < .002)
    || Math.hypot(d.x - 21.3, d.z - 36.6435) < .002 || Math.hypot(d.x - 14.402, d.z - 38.8205) < .002);
  assert(doors.length === 3, 'DSA主门、小门及控制室门均须保留');
  for (const door of doors) { door.activate(); door.update(.5, null, 'manual'); }
  h.scene.updateMatrixWorld(true);
  let walkingSamples = 0, entrySamples = 0;
  const walk = (points, radius, label) => {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], z = points[i], steps = Math.ceil(Math.hypot(z[0] - a[0], z[1] - a[1]) / .04);
      for (let j = 0; j <= steps; j++) {
        const x = a[0] + (z[0] - a[0]) * j / steps, y = a[1] + (z[1] - a[1]) * j / steps;
        assert(b.collision.clear(x, y, radius), `${label}受阻：${x.toFixed(3)},${y.toFixed(3)}`);
        walkingSamples++;
      }
    }
  };
  walk([[15.949, 34.65], [15.949, 36.65], [20.45, 36.65], [22.10, 36.6435]], .40, '主入口至小门的0.80m连续通道');
  walk([[15.949, 36.65], [15.35, 37.0], [15.35, 41.65], [18.90, 41.65], [18.90, 37.10]], .40, '床旁及床尾0.80m环行通道');
  walk([[13.70, 38.8205], [15.35, 38.8205]], .27, '控制室门双向通行');
  for (let x = 15.30; x <= 16.61; x += .13) for (let z = 35.65; z <= 36.91; z += .13) {
    assert(b.collision.clear(x, z, .035, false), '主门内不得出现座椅、柜子或图纸说明形成的障碍');
    entrySamples++;
  }
  // The recovered deep control-room jamb reaches the clean face. Sample
  // 60 mm inside its original end, rather than inside that real door frame.
  for (const [x, z] of [[21.75, 37.10], [14.72, 39.26], [.34, 26.72]])
    assert(b.collision.clear(x, z, .03, false), 'M10-Q4/M1023编号不能变成墙块');
  const source = beams.source?.getWorldPosition(new THREE.Vector3());
  const detector = beams.detector?.getWorldPosition(new THREE.Vector3());
  assert(source && detector && Math.hypot(source.x - detector.x, source.z - detector.z) < .002
    && source.y < b.floor.y + .8 && detector.y > b.floor.y + 1.8, '球管与探测器须在检查床下方与上方对向安装');
  const armBox = new THREE.Box3().setFromObject(equipment.get('吊装C臂'));
  assert(armBox.max.y <= b.floor.y + b.floor.ceiling && armBox.min.y > b.floor.y + .05,
    'C臂及吊轨须位于实际地面与吊顶之间');
  const mattress = b.group.getObjectByName('DSA · 检查床床垫');
  const bedBox = new THREE.Box3().setFromObject(mattress), bedCentre = bedBox.getCenter(new THREE.Vector3());
  const frame = b.group.getObjectByName('DSA · 连续C形机架');
  const position = frame.geometry.getAttribute('position'), ends = { top: [], bottom: [] };
  const frameBox = new THREE.Box3().setFromObject(frame);
  for (let i = 0; i < position.count; i++) {
    const p = frame.localToWorld(new THREE.Vector3().fromBufferAttribute(position, i));
    if (Math.abs(p.y - frameBox.max.y) < .0001) ends.top.push(p);
    if (Math.abs(p.y - frameBox.min.y) < .0001) ends.bottom.push(p);
  }
  const orbitX = [...ends.top, ...ends.bottom].reduce((sum, p) => sum + p.x, 0)
    / (ends.top.length + ends.bottom.length);
  assert(Math.abs(orbitX - bedCentre.x) < .003 && Math.abs(source.x - bedCentre.x) < .002
    && source.z > bedBox.min.z + .35 && source.z < bedBox.max.z - .35,
  '检查床须位于实际C形机架圆心及球管探测器中线，不能仅摆在偏心C臂尖端');
  const frontal = b.floor.views.find(v => v.name === 'DSA');
  assert(Math.abs(frontal.x - bedCentre.x) < .002 && Math.abs(frontal.lookX - bedCentre.x) < .002
    && frontal.z > bedBox.max.z + .70 && b.collision.clear(frontal.x, frontal.z), 'DSA默认观察点须在床尾正对床中线');

  // Check the installed solids at each shared load-bearing junction. A
  // bounding-box overlap alone would miss the old gap beside the curved C.
  const doubleSide = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const contains = (object, point) => {
    let inside = false;
    object.traverse(mesh => {
      if (!mesh.isMesh || inside) return;
      const saved = mesh.material; mesh.material = doubleSide;
      const ray = new THREE.Raycaster(point, new THREE.Vector3(.371, .529, .763).normalize(), .000001, 12);
      const hits = ray.intersectObject(mesh, false).map(hit => hit.distance)
        .filter((d, i, all) => !i || d - all[i - 1] > .00001);
      mesh.material = saved;
      if (hits.length % 2) inside = true;
    });
    return inside;
  };
  const support = name => b.group.getObjectByName('DSA · ' + name);
  const ceiling = b.floor.ceiling;
  const joints = [
    ['吊轨滑车', '悬吊回转座', [-.73, ceiling - .26, -.50]],
    ['悬吊回转座', 'L臂上横梁', [-.75, ceiling - .38, -.49]],
    ['L臂上横梁', 'L臂立柱', [-1.15, ceiling - .41, -.28]],
    ['L臂立柱', '悬吊肘关节', [-1.16, 2.25, -.28]],
    ['悬吊肘关节', 'C臂承托斜臂', [-1.14, 2.20, -.28]],
    ['C臂承托斜臂', 'C臂轨道承托座', [-.76, 1.73, -.28]],
    ['C臂轨道承托座', '连续C形机架', [-.74, 1.70, -.02]],
    ['连续C形机架', '探测器连接颈', [.44, 1.885, 0]],
    ['连续C形机架', '球管连接颈', [.44, .339, 0]],
  ];
  for (const [a, z, p] of joints) {
    const point = equipment.get('吊装C臂').localToWorld(new THREE.Vector3(...p));
    assert(contains(support(a), point) && contains(support(z), point), `吊臂存在实际断点：${a} / ${z}`);
  }
  const tableJoints = [
    ['检查床升降柱', '床板承托座', [0, .76, .66]],
    ['床板承托座', '碳纤维床板', [0, .87, .66]],
  ];
  for (const [a, z, p] of tableJoints) {
    const point = equipment.get('碳纤维悬浮检查床').localToWorld(new THREE.Vector3(...p));
    assert(contains(support(a), point) && contains(support(z), point), `检查床缺少实际承托：${a} / ${z}`);
  }
  // Inspect the rendered, locally batched trolley rather than trusting its
  // part names: each wheel stem must connect continuously to the worktop.
  const trolley = equipment.get('无菌器械推车');
  let trolleySupportSamples = 0;
  for (const x of [-.28, .28]) for (const z of [-.20, .20]) {
    for (let y = .095; y <= .795; y += .02) {
      assert(contains(trolley, trolley.localToWorld(new THREE.Vector3(x, y, z))),
        '器械推车脚轮与台面之间存在悬空断点：' + x + '/' + z + '/' + y.toFixed(3));
      trolleySupportSamples++;
    }
    const base = trolley.localToWorld(new THREE.Vector3(x, .23, z));
    assert(contains(trolley, base), '器械推车下层底架须连接四角立柱');
  }
  doubleSide.dispose();
  let equipmentVertices = 0;
  for (const name of ['碳纤维悬浮检查床', '吊装C臂', '悬吊影像屏', '悬吊辐射防护', '床头麻醉监护']) {
    equipment.get(name).traverse(mesh => {
      if (!mesh.isMesh) return;
      const position = mesh.geometry.getAttribute('position');
      for (let i = 0; i < position.count; i++) {
        const p = mesh.localToWorld(new THREE.Vector3().fromBufferAttribute(position, i));
        if (p.y < b.floor.y + .025 || p.y > b.floor.y + 1.80) continue;
        assert(!b.collision.clear(p.x, p.z, .012, false), `DSA设备实际外伸部位缺少碰撞：${name} ${p.x},${p.z}`);
        equipmentVertices++;
      }
    });
  }
  const observation = [];
  b.group.traverse(o => { if (o.userData.protectiveWindow === 'DSA 防护观察窗') observation.push(o); });
  assert(observation.length === 1 && observation[0].geometry.type === 'PlaneGeometry',
    'DSA与控制室之间须采用一整块单层双面玻璃');
  const window = observation[0], windowBox = new THREE.Box3().setFromObject(window);
  let observationRays = 0;
  for (const fraction of [-.38, -.19, 0, .19, .38]) for (const y of [-.40, 0, .40]) for (const side of [-1, 1]) {
    const target = window.localToWorld(new THREE.Vector3(fraction, y, 0));
    const normal = window.getWorldDirection(new THREE.Vector3()).multiplyScalar(side);
    const ray = new THREE.Raycaster(target.clone().addScaledVector(normal, .09), normal.negate(), 0, .18);
    const hits = ray.intersectObject(b.group, true);
    assert(hits.length === 1 && hits[0].object === window, '整块观察窗中间不得有竖框、横档、贴条或重叠玻璃');
    observationRays++;
  }
  assert(windowBox.max.z - windowBox.min.z > 1.70, '原FHC1814观察窗宽度须保留');
  assert(displays.length === 1, '须有独立悬吊血管影像屏');
  let screenRays = 0;
  const display = displays[0], normal = display.getWorldDirection(new THREE.Vector3());
  for (const x of [-.50, 0, .50]) for (const y of [-.28, 0, .28]) {
    const target = display.localToWorld(new THREE.Vector3(x, y, 0));
    const from = target.clone().addScaledVector(normal, .60);
    const hit = new THREE.Raycaster(from, normal.clone().negate(), 0, .62).intersectObject(b.group, true)[0];
    assert(hit?.object === display && hit.distance > .599, '悬吊影像屏须实际可见且不被外壳覆盖');
    screenRays++;
  }
  const console = equipment.get('控制室双屏操作台'), chair = equipment.get('控制室座椅');
  assert(console.position.x < 14.46 && chair.position.x < console.position.x - .6
    && Math.abs(console.rotation.y + Math.PI / 2) < .001, '控制室座椅和显示器须朝向原FHC1814防护观察窗');
  let consoleDisplays = 0;
  console.traverse(o => {
    if (!o.userData.dsaConsoleDisplay) return;
    assert(o.material.map === display.material.map, '控制台须显示DSA影像，而非通用病历界面');
    consoleDisplays++;
  });
  assert(consoleDisplays === 2, '控制室须保留两块实际影像屏');
  for (const door of doors) { door.hold = 0; door.update(10, null, 'manual'); }
  return { equipment: equipment.size, walkingSamples, entrySamples, screenRays, originalDoors: doors.length,
    noteArtifactsClear: true, beamAligned: true, bedInOrbitCentre: true, frontalView: true,
    connectedJoints: joints.length, tableSupportJoints: tableJoints.length,
    equipmentVertices, observationRays, singleObservationPane: true,
    consoleDisplays, consoleFacesWindow: true, trolleySupportSamples };
}

export function checkDsaFittings(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const b = h.built[1], equipment = new Map();
  const result = { equipmentVertices: 0, screenRays: 0, catheterPackages: 0, cavityRays: 0,
    playerSteps: 0, doorModes: 0, controls: 0, insetApproachSamples: 0 };
  h.scene.updateMatrixWorld(true);
  b.group.traverse(o => { if (o.userData.dsaEquipment) equipment.set(o.userData.dsaEquipment, o); });
  for (const name of ['三面墙内嵌导管护理中控', '双区保温柜', '抢救车与除颤监护', '备用呼吸机', '移动双瓶负压吸引'])
    assert(equipment.has(name), 'DSA介入辅助设备缺失：' + name);
  for (const [name, object] of equipment) object.traverse(mesh => {
    if (mesh.userData.catheterPackage) {
      const box = new THREE.Box3().setFromObject(mesh);
      assert(box.max.y - box.min.y > 1.05, '导管柜须有实际长包装挂架与耗材'); result.catheterPackages++;
    }
    if (!mesh.isMesh) return;
    const position = mesh.geometry.attributes.position;
    for (let i = 0; i < position.count; i++) {
      const p = mesh.localToWorld(new THREE.Vector3().fromBufferAttribute(position, i));
      if (p.y < b.floor.y + .025 || p.y > b.floor.y + 1.80) continue;
      assert(!b.collision.clear(p.x, p.z, .012, false), 'DSA实际设备外伸缺少碰撞：' + name);
      result.equipmentVertices++;
    }
    // The chair's cutout mesh fabric also has a mapped plane; it is not a display.
    if (mesh.geometry.type === 'PlaneGeometry' && mesh.material.map && !mesh.material.transparent && !mesh.material.alphaTest) {
      for (const x of [-.25, 0, .25]) for (const y of [-.30, 0, .30]) {
        const p = mesh.localToWorld(new THREE.Vector3(mesh.geometry.parameters.width * x, mesh.geometry.parameters.height * y, 0));
        const n = mesh.getWorldDirection(new THREE.Vector3());
        const hit = new THREE.Raycaster(p.clone().addScaledVector(n, .14), n.negate(), 0, .15).intersectObject(b.group, true)[0];
        assert(hit?.object === mesh, 'DSA设备屏面被外壳遮盖：' + mesh.name); result.screenRays++;
      }
    }
  });
  assert(result.catheterPackages === 3, 'DSA玻璃柜须保留三列悬挂长导管包装');
  const wall = equipment.get('三面墙内嵌导管护理中控');
  const recesses = []; wall.traverse(o => { if (o.userData.clinicalRecess) recesses.push(o); });
  assert(recesses.length === 5 && new Set(recesses.map(o => o.userData.clinicalRecess.wall)).size === 3,
    'DSA导管、护理、中控及补充储物须分散在三面原厚墙中');
  for (const recess of recesses) {
    const s = recess.userData.clinicalRecess;
    const y = s.kind === 'catheter' ? s.low + .08 : s.kind === 'storage' ? s.low + .20
      : s.kind === 'nursing' ? s.high - .37 : (s.low + s.high) / 2;
    const p = recess.localToWorld(new THREE.Vector3(.12, y, .08));
    const n = new THREE.Vector3(0, 0, -1).transformDirection(recess.matrixWorld);
    const hit = new THREE.Raycaster(p, n, 0, .60).intersectObject(b.group, true).find(hit => !hit.object.material.transparent);
    const local = hit && recess.worldToLocal(hit.point.clone());
    assert(local && local.z < (s.kind === 'catheter' || s.kind === 'storage' ? -s.depth + .04 : s.kind === 'nursing' ? -.10 : -.01),
      'DSA内嵌设备没有真实空腔：' + s.kind);
    result.cavityRays++;
  }
  const warmer = equipment.get('双区保温柜');
  for (const [low] of warmer.userData.warmingCabinet.zones) {
    const p = warmer.localToWorld(new THREE.Vector3(.08, low + .26, .1));
    const n = new THREE.Vector3(0, 0, -1).transformDirection(warmer.matrixWorld);
    const hits = new THREE.Raycaster(p, n, 0, .65).intersectObject(b.group, true);
    const back = hits.find(hit => !hit.object.material.transparent);
    assert(hits[0]?.object.userData.warmingGlass && back && warmer.worldToLocal(back.point.clone()).z < -.23,
      'DSA保温柜须有透明门、真实空腔与背板'); result.cavityRays++;
  }
  const control = wall.userData.control;
  let lighting;
  b.group.traverse(o => { if (o.userData.dsaRoomLighting) lighting = o.userData.dsaRoomLighting; });
  assert(lighting, 'DSA须装配实际术野照明');
  const targets = b.exhibits.filter(item => item.type === 'roomControl' && !item.curtain && item.x > 10), saved = { ...control.state };
  assert(targets.length === 2, 'DSA中控缺少灯光或计时交互');
  assert(targets.every(t => t.canReach({ x: 17.7, z: 42.3 }) && !t.canReach({ x: 17.7, z: 43.9 })), 'DSA中控不能从南墙背面触发');
  try {
    control.setBrightness(1); lighting.setBrightness(1);
    for (const value of [.65, .35, 1]) {
      targets[0].activate(); assert(control.state.brightness === value && lighting.brightness === value, 'DSA中控须联动实际术野灯光');
      assert(lighting.lamps.length === 2 && lighting.lamps.every(light => Math.abs(light.intensity - 1.7 * value) < .00001)
        && Math.abs(lighting.material.emissiveIntensity - lighting.baseIntensity * value) < .00001, 'DSA中控须改变真实灯具亮度');
    }
    control.state.running = true; control.state.started = null;
    const initial = control.state.operating; control.update(500); control.update(502);
    assert(control.state.operating === initial + 2, 'DSA计时首次进入不得累加全局时钟');
    targets[1].activate(); control.update(505); assert(control.state.operating === initial + 2, 'DSA暂停须停止计时');
    targets[1].activate(); control.update(506); assert(control.state.operating === initial + 3, 'DSA继续须恢复计时');
    result.controls = 2;
  } finally { Object.assign(control.state, saved); control.update(saved.started ?? 0); lighting.setBrightness(saved.brightness); }
  const doors = b.doors.filter(d => [[15.949, 35.399], [21.3, 36.6435], [14.402, 38.8205]]
    .some(p => Math.hypot(d.x - p[0], d.z - p[1]) < .002));
  const routes = [
    [[15.949, 34.65], [15.949, 36.65], [20.45, 36.65], [22.10, 36.6435]],
    [[15.949, 36.65], [15.35, 37], [15.35, 41.65], [18.9, 41.65], [18.9, 37.1]],
    [[13.7, 38.8205], [15.35, 38.8205]],
    [[18.9, 41.65], [17.7, 42.15], [17.7, 42.4]],
    [[15.949, 36.65], [17.73, 36.65], [19.38, 36.65]],
    [[20.35, 36.65], [20.35, 38.35]],
    [[18.9, 41.65], [18.9, 42.55], [20.12, 42.65]],
    [[18.9, 41.65], [16.3, 41.65], [16.3, 42.55]],
  ];
  try {
    for (const door of doors) { door.activate(); door.update(.5, null, 'manual'); }
    for (const route of routes.slice(4)) for (let i = 1; i < route.length; i++) {
      const a = route[i - 1], b = route[i], count = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .04);
      for (let j = 0; j <= count; j++) {
        const x = a[0] + (b[0] - a[0]) * j / count, z = a[1] + (b[1] - a[1]) * j / count;
        assert(h.built[1].collision.clear(x, z, .40), `DSA内嵌工位0.80m操作来向受阻：${x},${z}`);
        result.insetApproachSamples++;
      }
    }
    for (const mode of ['manual', 'auto']) {
      for (const route of routes) {
        h.go(2, ...route[0], ...route[1]); const player = h.player, p = player.position;
        for (const d of doors) { d.hold = 0; d.update(10, null, 'manual'); }
        for (const point of [...route.slice(1), ...route.slice(0, -1).reverse()]) {
          const distance = Math.hypot(p.x - point[0], p.z - point[1]), count = Math.ceil(distance / .025);
          player.keys.add('KeyW'); player.keyDeadline = Infinity;
          for (let i = 0; i < count + 90; i++) {
            const remaining = Math.hypot(p.x - point[0], p.z - point[1]); if (remaining < .0001) break;
            const dt = Math.min(distance / count, remaining) / 1.72;
            player.yaw = Math.atan2(p.x - point[0], p.z - point[1]);
            for (const d of doors) {
              if (mode === 'manual' && Math.hypot(p.x - d.x, p.z - d.z) < d.range) d.activate();
              d.update(dt, p, mode);
            }
            player.speed = 1.72; player.update(dt, b.collision, false); result.playerSteps++;
          }
          assert(Math.hypot(p.x - point[0], p.z - point[1]) < .001, 'DSA实际往返路线受阻：' + mode + ' / ' + point);
        }
        player.resetInput();
      }
      result.doorModes++;
    }
    return result;
  } finally {
    h.player.resetInput(); for (const d of doors) { d.hold = 0; d.update(10, null, 'manual'); }
  }
}

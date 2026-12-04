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
  for (const [x, z] of [[21.75, 37.10], [14.72, 39.30], [.34, 26.72]])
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

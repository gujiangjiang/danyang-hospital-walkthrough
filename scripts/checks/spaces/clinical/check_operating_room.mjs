// Exercise the installed room after batching, including real Player movement.
export function checkOperatingRoom(h, THREE) {
  const assert = (ok, text) => { if (!ok) throw new Error(text); };
  const b = h.built[1], equipment = new Map(), screens = [], recesses = [], heads = [], mobileUnits = [];
  const result = { equipment: 0, clearanceSamples: 0, playerSteps: 0, doorModes: 0,
    equipmentVertices: 0, screenRays: 0, recessRays: 0, warmingRays: 0, supportSamples: 0, controls: 0,
    nursingWorkstation: null };
  h.scene.updateMatrixWorld(true);
  b.group.traverse(o => {
    if (o.userData.operatingEquipment) equipment.set(o.userData.operatingEquipment, o);
    if (o.userData.operatingEquipment === '移动C臂机') mobileUnits.push(o);
  });
  for (const name of ['分段电动手术床', '双头无影灯与屏幕吊臂', '三面墙内嵌储物护理中控', '麻醉工作台',
    '麻醉工作站与呼吸模块', '备用呼吸机', '麻醉供气监护吊塔', '外科双臂吊塔', '无菌器械托盘车',
    '抢救车与除颤监护', '双通道气囊止血器', '双区保温柜', '备用双瓶吸引器', '移动C臂机'])
    assert(equipment.has(name), '手术室缺少实际设备：' + name);
  result.equipment = equipment.size;
  assert(mobileUnits.length === 1, '手术室应有一台移动 C 臂机');
  const [mobile] = mobileUnits;
  for (const part of ['连续弧形机架', '平板探测器', 'X 射线球管', '待机控制屏'])
    assert(mobile.getObjectByName('移动C臂 · ' + part), '移动 C 臂缺少实体：' + part);
  const parking = new THREE.Box3().setFromObject(mobile, true);
  assert(Math.abs(parking.min.y - b.floor.y) < .002, '移动 C 臂脚轮须接地');
  for (const name of ['分段电动手术床', '备用呼吸机', '抢救车与除颤监护', '备用双瓶吸引器'])
    assert(!parking.intersectsBox(new THREE.Box3().setFromObject(equipment.get(name), true)),
      '移动 C 臂与邻近设备重叠：' + name);
  for (const object of equipment.values()) object.traverse(o => {
    if (o.isMesh && o.geometry.type === 'PlaneGeometry' && o.material.map && !o.material.transparent) screens.push(o);
    if (o.userData.clinicalRecess && !['anesthesia', 'supplies'].includes(o.userData.clinicalRecess.kind)) recesses.push(o);
    if (o.userData.surgicalLightHead) heads.push(o);
  });
  const doors = b.doors.filter(d => [[2.4425, 24.691], [-.030, 26.3315], [1.1475, 31.001]]
    .some(p => Math.hypot(d.x - p[0], d.z - p[1]) < .002));
  assert(doors.length === 3, '手术室三个原门洞均须保留');
  const routes = [
    [[2.44, 23.5], [2.44, 25.55], [1.45, 25.55], [1.45, 30.1], [1.148, 30.1], [1.148, 31.7]],
    [[-.8, 26.3315], [1.45, 26.3315]],
    [[1.45, 30.1], [3.78, 30.1], [3.78, 26.5], [1.45, 26.5], [1.45, 30.1]],
    [[3.78, 28.1], [3.78, 27.75], [4.9, 27.75]],
    [[3.78, 26.5], [3.78, 25.80], [4.20, 25.80]],
    [[3.78, 30.1], [2.76, 30.1]],
    [[3.78, 30.1], [4.60, 30.1]],
  ];
  const close = d => { d.hold = 0; d.update(10, null, 'manual'); };
  try {
    for (const d of doors) { close(d); d.activate(); d.update(.5, null, 'manual'); }
    for (const route of routes) for (let i = 1; i < route.length; i++) {
      const a = route[i - 1], q = route[i], count = Math.ceil(Math.hypot(q[0] - a[0], q[1] - a[1]) / .04);
      for (let j = 0; j <= count; j++) {
        const x = a[0] + (q[0] - a[0]) * j / count, z = a[1] + (q[1] - a[1]) * j / count;
        assert(b.collision.clear(x, z, .40), `手术室0.80m连续通路受阻：${x.toFixed(3)},${z.toFixed(3)}`);
        result.clearanceSamples++;
      }
    }
    for (const mode of ['manual', 'auto']) {
      for (const route of routes) {
        h.go(2, ...route[0], ...route[1]);
        const player = h.player, p = player.position;
        for (const d of doors) close(d);
        for (const point of [...route.slice(1), ...route.slice(0, -1).reverse()]) {
          const distance = Math.hypot(p.x - point[0], p.z - point[1]), count = Math.ceil(distance / .025);
          player.yaw = Math.atan2(p.x - point[0], p.z - point[1]);
          player.keys.add('KeyW'); player.keyDeadline = Infinity;
          for (let j = 0; j < count + 90; j++) {
            const remaining = Math.hypot(p.x - point[0], p.z - point[1]);
            if (remaining < .0001) break;
            player.yaw = Math.atan2(p.x - point[0], p.z - point[1]);
            const dt = Math.min(distance / count, remaining) / 1.72;
            for (const d of doors) {
              if (mode === 'manual' && Math.hypot(p.x - d.x, p.z - d.z) < d.range) d.activate();
              d.update(dt, p, mode);
            }
            player.speed = 1.72; player.update(dt, b.collision, false); result.playerSteps++;
          }
          assert(Math.hypot(p.x - point[0], p.z - point[1]) < .001, `手术室实际行走受阻：${mode} → ${point}`);
        }
        player.resetInput();
      }
      result.doorModes++;
    }
    h.scene.updateMatrixWorld(true);
    for (const [name, object] of equipment) object.traverse(mesh => {
      if (!mesh.isMesh) return;
      const pos = mesh.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const p = mesh.localToWorld(new THREE.Vector3().fromBufferAttribute(pos, i));
        if (p.y < b.floor.y + .025 || p.y > b.floor.y + 1.80) continue;
        assert(!b.collision.clear(p.x, p.z, .012, false), '手术室设备外伸缺少碰撞：' + name);
        result.equipmentVertices++;
      }
    });
    for (const face of screens) for (const x of [-.25, 0, .25]) for (const y of [-.35, 0, .35]) {
      const target = face.localToWorld(new THREE.Vector3(face.geometry.parameters.width * x, face.geometry.parameters.height * y, 0));
      const normal = face.getWorldDirection(new THREE.Vector3());
      const hit = new THREE.Raycaster(target.clone().addScaledVector(normal, .20), normal.negate(), 0, .21)
        .intersectObject(b.group, true)[0];
      assert(hit?.object === face, '设备屏幕被外壳或设备遮住：' + face.name); result.screenRays++;
    }
    const wall = equipment.get('三面墙内嵌储物护理中控');
    assert(recesses.length === 4 && new Set(recesses.map(o => o.userData.clinicalRecess.wall)).size === 3,
      '玻璃储物、护理电脑和中控须分散在三面真实加厚墙中');
    for (const recess of recesses) {
      const spec = recess.userData.clinicalRecess;
      const y = spec.kind === 'storage' ? spec.low + .20 : spec.kind === 'nursing' ? spec.high - .37 : (spec.low + spec.high) / 2;
      const target = recess.localToWorld(new THREE.Vector3(.12, y, .08));
      const direction = new THREE.Vector3(0, 0, -1).transformDirection(recess.matrixWorld);
      const hit = new THREE.Raycaster(target, direction, 0, .60).intersectObject(b.group, true)
        .find(hit => !hit.object.material.transparent);
      const local = hit && recess.worldToLocal(hit.point.clone());
      assert(local && (spec.kind === 'storage' ? local.z < -spec.depth + .04 : spec.kind === 'nursing' ? local.z < -.10 : local.z < -.01),
        '内嵌开口被实心墙皮覆盖或没有真实深度：' + spec.kind);
      result.recessRays++;
    }
    const nursing = recesses.find(o => o.userData.clinicalRecess.kind === 'nursing');
    const lower = nursing.getObjectByName('护理窗格 · 下层操作台'), upper = nursing.getObjectByName('护理窗格 · 上层显示器层板');
    const pc = nursing.children.find(o => o.userData.desktopComputer);
    assert(lower && upper && pc, '护理窗格须有上下两层及通用电脑，不能沿用护理记录面板');
    const bounds = object => {
      const box = new THREE.Box3(), inverse = nursing.matrixWorld.clone().invert();
      object.traverse(mesh => {
        if (!mesh.isMesh) return;
        const matrix = new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld), pos = mesh.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) box.expandByPoint(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(matrix));
      });
      return box;
    };
    const lb = bounds(lower), ub = bounds(upper), monitor = pc.children.find(o => o.userData.computerMonitor);
    assert(monitor, '上层须使用完整的通用显示器及底座');
    const mb = bounds(monitor), lowerHeight = ub.min.y - lb.max.y;
    const upperHeight = nursing.userData.clinicalRecess.high - .008 - ub.max.y;
    assert(Math.abs(upperHeight / lowerHeight - 3) < .01, '护理窗格上下实际净空须按3:1分配');
    const seated = (box, shelf) => Math.abs(box.min.y - shelf.max.y) < .001
      && box.min.x >= shelf.min.x && box.max.x <= shelf.max.x && box.min.z >= shelf.min.z && box.max.z <= shelf.max.z;
    assert(seated(mb, ub), '上层显示器须由实际层板完整承托');
    const parts = Object.fromEntries(pc.children.filter(o => o.userData.computerPeripheral).map(o => [o.userData.computerPeripheral, o]));
    assert(['host', 'keyboard', 'mousepad', 'mouse'].every(role => parts[role]), '下层须有主机、键盘、鼠标垫和鼠标');
    const peripheralBounds = ['host', 'keyboard', 'mousepad'].map(role => bounds(parts[role]));
    assert(peripheralBounds.every(box => seated(box, lb) && box.max.y < ub.min.y), '下层外设须落在台面上且不碰上层板');
    assert(!peripheralBounds[0].intersectsBox(peripheralBounds[1]) && !peripheralBounds[0].intersectsBox(peripheralBounds[2])
      && !peripheralBounds[1].intersectsBox(peripheralBounds[2]), '主机、键盘与鼠标垫不得互相重叠');
    result.nursingWorkstation = { upperHeight: +upperHeight.toFixed(3), lowerHeight: +lowerHeight.toFixed(3), peripherals: Object.keys(parts).length };
    const warmer = equipment.get('双区保温柜'), panes = [];
    warmer.traverse(o => { if (o.userData.warmingGlass) panes.push(o); });
    assert(panes.length === 2, '保温柜须有两个独立玻璃门空腔');
    for (const [low] of warmer.userData.warmingCabinet.zones) {
      const from = warmer.localToWorld(new THREE.Vector3(.08, low + .26, .10));
      const direction = new THREE.Vector3(0, 0, -1).transformDirection(warmer.matrixWorld);
      const hits = new THREE.Raycaster(from, direction, 0, .65).intersectObject(b.group, true);
      assert(hits[0]?.object.userData.warmingGlass, '保温柜玻璃门前不得有实心面板');
      const back = hits.find(hit => !hit.object.material.transparent);
      assert(back && warmer.worldToLocal(back.point.clone()).z < -.23, '保温柜须有可见空腔和背板');
      result.warmingRays++;
    }
    assert(Math.abs(new THREE.Box3().setFromObject(warmer).min.y - b.floor.y) < .002, '保温柜须通过支脚接地');
    const double = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    const contains = (object, point) => {
      let inside = false;
      object.traverse(mesh => {
        if (!mesh.isMesh || inside || mesh.material.transparent) return;
        const saved = mesh.material; mesh.material = double;
        const normalMatrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
        for (const direction of [new THREE.Vector3(.371, .529, .763).normalize(), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1)]) {
          const hit = new THREE.Raycaster(point, direction, .000001, 8).intersectObject(mesh, false)[0];
          if (hit && hit.face.normal.clone().applyNormalMatrix(normalMatrix).dot(direction) > .00001) { inside = true; break; }
        }
        mesh.material = saved;
        // Batching can merge overlapping closed parts. The first exiting
        // surface still proves containment when global ray parity is even.
      });
      return inside;
    };
    const connected = (object, a, q) => {
      const count = Math.ceil(Math.hypot(...a.map((n, i) => n - q[i])) / .025);
      for (let i = 1; i < count; i++) {
        const p = new THREE.Vector3(...a).lerp(new THREE.Vector3(...q), i / count);
        const local = p.toArray();
        assert(contains(object, object.localToWorld(p)), '吊臂或设备承托存在实际断点：' + object.name + ' / ' + local.join(','));
        result.supportSamples++;
      }
    };
    try {
      const lights = equipment.get('双头无影灯与屏幕吊臂');
      assert(heads.length === 2, '须有两个独立花瓣LED灯头');
      for (const arm of lights.userData.surgicalLightRig.joints) {
        const chain = [arm.start, arm.elbow, arm.tip, arm.anchor];
        for (let i = 1; i < chain.length; i++) connected(lights, chain[i - 1], chain[i]);
      }
      const screenChain = lights.userData.surgicalLightRig.screenJoints;
      for (let i = 1; i < screenChain.length; i++) connected(lights, screenChain[i - 1], screenChain[i]);
      for (const name of ['麻醉供气监护吊塔', '外科双臂吊塔']) {
        const pendant = equipment.get(name), chain = pendant.userData.medicalPendant.joints;
        for (let i = 1; i < chain.length; i++) connected(pendant, chain[i - 1], chain[i]);
        connected(pendant, [-.112, 1.125, .125], [-.112, 1.70, .125]);
        connected(pendant, [-.27, 1.20, .02], [-.112, 1.20, .125]);
      }
      connected(equipment.get('无菌器械托盘车'), [.08, .10, -.12], [.08, 1.10, -.12]);
      connected(equipment.get('分段电动手术床'), [0, .12, .18], [0, .90, .18]);
      connected(mobile, [-.64, .16, 0], [-.64, 1.02, 0]);
      connected(mobile, [-.64, 1.08, 0], [-.36, 1.08, 0]);
    } finally { double.dispose(); }
    const control = wall.userData.control, lights = equipment.get('双头无影灯与屏幕吊臂');
    const targets = b.exhibits.filter(item => item.type === 'roomControl' && !item.curtain && item.x < 6);
    assert(targets.length === 2, '中控须提供灯光和计时两个真实交互');
    assert(targets.every(t => t.canReach({ x: 4.85, z: 27.75 }) && !t.canReach({ x: 6.2, z: 28.1 })), '手术室中控须从房间内操作，不能穿过东侧实墙触发');
    const saved = { ...control.state };
    try {
      control.state.started = null; const initial = control.state.operating;
      control.update(500); assert(control.state.operating === initial, '首次进入不能累加全局时钟');
      control.update(502); assert(control.state.operating === initial + 2, '中控计时须持续推进');
      targets[1].activate(); control.update(505);
      assert(control.state.operating === initial + 2 && !control.state.running, '暂停须同时停止手术及麻醉计时');
      targets[1].activate(); control.update(506); assert(control.state.operating === initial + 3, '继续计时须恢复推进');
      control.setBrightness(1); lights.userData.setBrightness(1);
      for (const value of [.65, .35, 1]) {
        targets[0].activate();
        assert(control.state.brightness === value && lights.userData.surgicalLightRig.brightness === value, '中控亮度须联动实际无影灯');
        assert(Math.abs(lights.userData.surgicalLightRig.ledMaterial.emissiveIntensity - 1.1 * value) < .00001, 'LED发光材质须随中控调光');
        lights.traverse(o => { if (o.isSpotLight) assert(Math.abs(o.intensity - 5.5 * value) < .00001, '实际无影灯光源须随中控调光'); });
      }
      result.controls = 2;
    } finally {
      Object.assign(control.state, saved); control.update(saved.started ?? 0);
      lights.userData.setBrightness(saved.brightness);
    }
    return result;
  } finally { h.player.resetInput(); for (const d of doors) close(d); }
}

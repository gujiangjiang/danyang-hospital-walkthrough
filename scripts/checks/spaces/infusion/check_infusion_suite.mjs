// Check the installed, batched furniture rather than nominal placement boxes.
export function checkInfusionSuite(h, THREE, inPolygon, footprintsOverlap) {
  const assert = (ok, text) => { if (!ok) throw new Error(text); };
  const b = h.built[1], seats = [], stands = [], objects = [], beds = [], headwalls = [];
  const nebulizer = { counter: null, stools: [], bays: [], sign: null };
  const plaques = [], shelves = [];
  const result = { adultSeats: 0, childSeats: 0, stands: 0, hooks: 0, casters: 0,
    isolationSeats: 0, isolationHeadwalls: 0,
    bagSupports: 0, lowVertices: 0, roomVertices: 0, separationPairs: 0,
    aisleSamples: 0, seatApproaches: 0, playerSteps: 0, doorModes: 0, wardStands: 0, wardLowVertices: 0 };
  h.scene.updateMatrixWorld(true);
  b.group.traverse(o => {
    if (o.userData.infusionSeat) seats.push(o);
    if (o.userData.ivStand && o.name !== '注射室 · 输液架' && !o.parent.userData.criticalCareBranch) stands.push(o);
    if (o.userData.patientBed) beds.push(o);
    if (o.userData.bedHeadwall?.zone === '成人隔离') headwalls.push(o);
    if (o.userData.nebulizerCounter) nebulizer.counter = o;
    if (o.userData.nebulizerBay) nebulizer.bays.push(o);
    if (o.userData.nebulizerStool) nebulizer.stools.push(o);
    if (o.userData.sign?.title === '雾化台') nebulizer.sign = o;
    if (o.userData.sign?.kind === 'room') plaques.push(o);
    if (o.name === '大型输液库 · 袋装及瓶装输液货架') shelves.push(o);
  });
  for (const [name, x, z] of [['治疗室', 18.489, 19.4735], ['注射室', 15.68, 18.017], ['大型输液库', 18.5, 22.2145]]) {
    const at = plaques.filter(p => Math.abs(p.position.z - z) < .01 && Math.abs(p.position.x - x) < .45);
    assert(at.length === 1 && at[0].userData.sign.title === name && at[0].position.x > x
      && Math.sin(at[0].rotation.y) > .99, `输液区门牌须面向各自的入口外侧：${name}`);
    assert(b.doors.some(d => Math.hypot(d.x - x, d.z - z) < .003 && d.label === `${name} · 开门`),
      `门牌和开门提示须使用同一房名：${name}`);
  }
  assert(shelves.length === 2 && b.collision.clear(17.75, 23.52, .235, false), '大型输液库须有两个货架和可通行的取物走道');
  for (const name of ['软包诊疗床', '输液架', '注射扶手及托盘', '注射座凳', '蓝色双抽屉治疗车', '床旁隐私帘'])
    assert(b.group.getObjectByName(`注射室 · ${name}`), `注射室缺少${name}`);
  const injectionStand = b.group.getObjectByName('注射室 · 输液架');
  const injectionCasters = [];
  injectionStand.traverse(o => { if (o.userData.ivCaster) injectionCasters.push(o); });
  assert(injectionStand.userData.ivStand?.mounted === false && injectionCasters.length === 5
    && injectionCasters.every(o => Math.abs(new THREE.Box3().setFromObject(o).min.y - b.floor.y) < .002),
  '注射室须使用五轮接地的移动输液架');
  result.supportRoomPlaques = 3;
  result.infusionSupplyShelves = shelves.length;
  const adults = seats.filter(o => !o.userData.infusionSeat.pediatric);
  const children = seats.filter(o => o.userData.infusionSeat.pediatric && !o.userData.infusionSeat.isolation);
  const isolation = seats.filter(o => o.userData.infusionSeat.isolation);
  assert(adults.length === 42 && children.length === 10 && isolation.length === 4 && stands.length === seats.length,
    '公开输液席与儿童隔离四席均须配备输液架');
  result.adultSeats = adults.length; result.childSeats = children.length; result.stands = stands.length;
  const adultRoom = b.floor.rooms.find(p => inPolygon(p, 29.98, 11.48));
  const childRoom = b.floor.rooms.find(p => inPolygon(p, 16.24, 9.32));
  const adultBeds = beds.filter(bed => inPolygon(adultRoom, bed.position.x, bed.position.z));
  assert(adultBeds.length === 3 && headwalls.length === 1, '成人隔离东墙三个床位须共用一条设备带');
  assert(!beds.some(bed => inPolygon(childRoom, bed.position.x, bed.position.z)), '儿童隔离不得保留病床');
  const [band] = headwalls;
  const { wall, fullWall } = band.userData.bedHeadwall;
  const housing = band.children.find(child => child.userData.bedServiceBand);
  assert(fullWall && housing && Math.abs(wall[0] - 31.11) < .01, '成人隔离须在东墙安装整墙设备带');
  const run = new THREE.Box3().setFromObject(housing);
  assert(Math.abs(run.min.z - 9.192) < .065 && Math.abs(run.max.z - 14.31) < .065,
    '设备带两端须延伸到建筑15东墙的墙角');
  for (let z = run.min.z + .04; z <= run.max.z - .04; z += .08) {
    const ray = new THREE.Raycaster(new THREE.Vector3(wall[0] - .25, b.floor.y + 1.32, z), new THREE.Vector3(1, 0, 0), 0, .25);
    assert(ray.intersectObject(housing, true).length, '成人隔离整墙设备带不能出现断缝');
  }
  const modules = band.children.filter(child => child.userData.bedHeadwallModule);
  assert(modules.length === adultBeds.length, '连续设备带须给每床保留一套供气电源接口');
  for (const bed of adultBeds) {
    const port = modules.find(o => o.userData.bedHeadwallModule.number === bed.userData.patientBed.number);
    assert(port && Math.abs(port.getWorldPosition(new THREE.Vector3()).z - bed.position.z) < .01,
      '成人隔离接口未对齐实际床位');
  }
  band.traverse(o => assert(!o.userData.bedsideTerminal && !o.userData.wardBedsideScreen, '成人隔离设备带不装床头屏'));
  result.isolationHeadwalls = headwalls.length;
  for (const seat of isolation) {
    const { x, z } = seat.position;
    assert(inPolygon(childRoom, x, z) && x > 15.43 && x < 17.09
      && (z < 8.79 ? Math.cos(seat.rotation.y) > .99 : z > 9.79 && Math.cos(seat.rotation.y) < -.99),
    '儿童隔离座椅须沿建筑15原图南北座位带朝向中央');
    result.isolationSeats++;
  }
  for (const name of ['成人隔离', '儿童隔离', '雾化台']) {
    const view = b.floor.views.find(view => view.name === name);
    assert(view && b.collision.clear(view.x, view.z, .235, false), '输液区观察点须能站立：' + name);
  }
  const { counter, stools, bays, sign } = nebulizer;
  assert(counter && stools.length === 4 && bays.length === 4 && sign, '雾化台须有原位墙牌、四个工位和四张凳子');
  const station = new THREE.Box3().setFromObject(counter);
  assert(Math.abs(station.max.x - 27.87) < .015 && Math.abs(station.min.x - 27.148) < .015
    && Math.abs(station.min.z - 10.558) < .025 && Math.abs(station.max.z - 13.589) < .045, '雾化台须落在建筑15东墙原位');
  for (const [i, z] of [11.07, 11.80, 12.53, 13.25].entries()) {
    const stool = stools.find(o => o.userData.nebulizerStool === i + 1);
    const bay = bays.find(o => o.userData.nebulizerBay === i + 1);
    assert(stool && bay && Math.abs(stool.position.z - z) < .03 && Math.abs(stool.position.x - 26.72) < .05
      && Math.sin(stool.rotation.y) > .99 && Math.abs(new THREE.Box3().setFromObject(stool).min.y - b.floor.y) < .002,
    '雾化凳须落地并成排朝向东墙台面');
  }
  result.nebulizerStools = stools.length;
  const used = new Set();
  for (const seat of seats) {
    const { pediatric, isolation } = seat.userData.infusionSeat;
    const p = seat.getWorldPosition(new THREE.Vector3());
    const mobilePole = pediatric && !isolation;
    const pole = mobilePole ? stands.find(o => o.userData.ivStand.pediatric
      && Math.hypot(o.position.x - p.x + .05, o.position.z - p.z - .73) < .01)
      : seat.children.find(o => o.userData.ivStand?.mounted);
    assert(pole && !used.has(pole), '座椅与输液架须一一对应'); used.add(pole);
    assert(Math.abs(seat.userData.infusionChair.seatHeight - (pediatric ? .365 : .465)) < .001,
      '儿童须使用较低座面');
    objects.push(seat);
    if (mobilePole) objects.push(pole);
  }
  assert(used.size === stands.length, '不得有重复输液架');
  for (const pole of stands) {
    const tag = pole.userData.ivStand, hooks = [], casters = []; let loop;
    pole.traverse(o => {
      if (o.userData.ivHook) hooks.push(o);
      if (o.userData.ivCaster) casters.push(o);
      if (o.userData.ivLoop) loop = o;
    });
    assert(hooks.length === 4 && new Set(hooks.map(o => o.userData.ivHook.angle)).size === 4,
      '每套输液架须有四个独立的实际回弯挂钩');
    for (const hook of hooks) {
      const box = new THREE.Box3().setFromObject(hook);
      assert(box.max.y - box.min.y > .09, '挂钩须有下垂与回弯，不能只用横杆'); result.hooks++;
    }
    assert(casters.length === (tag.mounted ? 0 : 5), '儿童移动架须为五脚五轮，背装架不得重复落地');
    for (const caster of casters) {
      const box = new THREE.Box3().setFromObject(caster);
      assert(Math.abs(box.min.y - b.floor.y) < .002, '输液架脚轮须落地'); result.casters++;
    }
    assert(loop && pole.userData.ivBag, '吊袋须有真实挂环');
    const hook = hooks.find(o => o.userData.ivHook.angle === 0);
    const points = mesh => Array.from({ length: mesh.geometry.attributes.position.count }, (_, i) =>
      mesh.localToWorld(new THREE.Vector3().fromBufferAttribute(mesh.geometry.attributes.position, i)));
    let distance = Infinity;
    for (const p of points(loop)) for (const q of points(hook)) distance = Math.min(distance, p.distanceTo(q));
    assert(distance < .006, '吊袋挂环须穿过实际回弯钩，不能悬空'); result.bagSupports++;
    const box = new THREE.Box3().setFromObject(pole);
    assert(box.max.y - b.floor.y < (tag.pediatric ? 1.75 : 2.02), '儿童架须采用较低高度');
  }
  for (const item of objects) {
    const at = item.getWorldPosition(new THREE.Vector3());
    const room = b.floor.rooms.find(r => inPolygon(r, at.x, at.z));
    assert(room && item.userData.clinicalFootprint, '输液家具须在原净空间内并具有实际外伸碰撞');
    item.traverse(mesh => {
      if (!mesh.isMesh) return;
      const position = mesh.geometry.attributes.position;
      for (let i = 0; i < position.count; i++) {
        const p = mesh.localToWorld(new THREE.Vector3().fromBufferAttribute(position, i));
        if (p.y < b.floor.y + .005 || p.y > b.floor.y + 1.8) continue;
        assert(!b.collision.clear(p.x, p.z, .008, false), '脚踏、扶手、轮脚及挂袋实际外伸不得穿行');
        assert(inPolygon(room, p.x, p.z), '输液家具不得伸入原墙柱或相邻房间');
        result.lowVertices++; result.roomVertices++;
      }
    });
  }
  for (let i = 0; i < objects.length; i++) for (let j = i + 1; j < objects.length; j++) {
    assert(!footprintsOverlap(objects[i].userData.clinicalFootprint, objects[j].userData.clinicalFootprint),
      '输液座椅、脚踏与独立架的实际占地不能重叠'); result.separationPairs++;
  }
  const ward = h.built[2], wardPoles = [];
  ward.group.traverse(o => { if (o.userData.ivStand && o.parent.parent.userData.eicuPendant) wardPoles.push(o); });
  assert(wardPoles.length === 14 && wardPoles.every(pole => pole.userData.ivStand.mounted),
    '三层 EICU 每床须有两套随吊臂安装的输液架');
  for (const pole of wardPoles) {
    const at = pole.getWorldPosition(new THREE.Vector3());
    const room = ward.floor.rooms.find(r => inPolygon(r, at.x, at.z));
    assert(room && pole.parent.userData.criticalCareBranch && pole.parent.parent.userData.clinicalFootprint,
      'EICU 输液架须附在有真实碰撞的分支吊臂上');
    pole.traverse(mesh => {
      if (!mesh.isMesh) return;
      const position = mesh.geometry.attributes.position;
      for (let i = 0; i < position.count; i++) {
        const p = mesh.localToWorld(new THREE.Vector3().fromBufferAttribute(position, i));
        if (p.y < ward.floor.y + .005 || p.y > ward.floor.y + 1.8) continue;
        assert(!ward.collision.clear(p.x, p.z, .008, false) && inPolygon(room, p.x, p.z),
          'EICU 输液架的实际低位外伸须保持房内并参与碰撞'); result.wardLowVertices++;
      }
    });
    result.wardStands++;
  }
  const main = [[32, 21.2515], [30, 21.2515], [30, 15.6], [25.38, 15.6],
    [25.38, 27.0], [25.38, 15.6], [26.55, 15.6], [26.02, 14.25],
    [26.02, 11.0], [14, 11.0], [14, 12.11]];
  const approaches = adults.map(seat => {
    const z = seat.position.z + Math.cos(seat.rotation.y) * .88;
    return { path: [[25.38, z], [seat.position.x, z]], radius: .4 };
  }).concat(children.map(seat => {
    const x = seat.position.x + .88;
    // Reach the last north-row seat around the head of the new counter.
    const wayIn = x > 26.02 ? [[26.02, 10.22], [x, 10.22]] : [[x, 11]];
    return { path: [[26.02, 11], ...wayIn, [x, seat.position.z]], radius: .235 };
  }));
  const inspect = (path, radius) => {
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], z = path[i], n = Math.ceil(Math.hypot(z[0] - a[0], z[1] - a[1]) / .04);
      for (let j = 0; j <= n; j++) {
        const x = a[0] + (z[0] - a[0]) * j / n, pz = a[1] + (z[1] - a[1]) * j / n;
        assert(b.collision.clear(x, pz, radius, false), '输液通路受阻：' + x + ',' + pz + ' / ' + radius);
        result.aisleSamples++;
      }
    }
  };
  for (const door of b.doors) { door.hold = 0; door.update(10, null, 'manual'); }
  inspect(main, .4);
  for (const { path, radius } of approaches) { inspect(path, radius); result.seatApproaches++; }
  const door = b.doors.find(d => Math.hypot(d.x - 31.2, d.z - 21.2515) < .01);
  assert(door, '保留成人输液区原东侧门');
  try {
    for (const mode of ['manual', 'auto']) {
      for (const path of [main, ...approaches.map(a => a.path)]) {
        h.go(2, ...path[0], ...path[1]);
        const player = h.player, p = player.position;
        door.hold = 0; door.update(10, null, 'manual');
        for (const target of [...path.slice(1), ...path.slice(0, -1).reverse()]) {
          player.keys.add('KeyW'); player.keyDeadline = Infinity;
          const count = Math.ceil(Math.hypot(p.x - target[0], p.z - target[1]) / .025);
          for (let j = 0; j < count + 100; j++) {
            const remaining = Math.hypot(p.x - target[0], p.z - target[1]);
            if (remaining < .0001) break;
            const dt = Math.min(.025, remaining) / 1.72;
            player.yaw = Math.atan2(p.x - target[0], p.z - target[1]);
            if (mode === 'manual' && Math.hypot(p.x - door.x, p.z - door.z) < door.range) door.activate();
            door.update(dt, p, mode); player.speed = 1.72; player.update(dt, b.collision, false); result.playerSteps++;
          }
          assert(Math.hypot(p.x - target[0], p.z - target[1]) < .001,
            '输液区实际Player往返受阻：' + mode + ' / ' + target);
        }
        player.resetInput();
      }
      result.doorModes++;
    }
  } finally { h.player.resetInput(); door.hold = 0; door.update(10, null, 'manual'); }
  return result;
}

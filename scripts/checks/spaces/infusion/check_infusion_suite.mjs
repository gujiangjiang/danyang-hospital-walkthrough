// Check the installed, batched furniture rather than nominal placement boxes.
export function checkInfusionSuite(h, THREE, inPolygon, footprintsOverlap) {
  const assert = (ok, text) => { if (!ok) throw new Error(text); };
  const b = h.built[1], seats = [], stands = [], objects = [];
  const result = { adultSeats: 0, childSeats: 0, stands: 0, hooks: 0, casters: 0,
    bagSupports: 0, lowVertices: 0, roomVertices: 0, separationPairs: 0,
    aisleSamples: 0, seatApproaches: 0, playerSteps: 0, doorModes: 0, wardStands: 0, wardLowVertices: 0 };
  h.scene.updateMatrixWorld(true);
  b.group.traverse(o => {
    if (o.userData.infusionSeat) seats.push(o);
    if (o.userData.ivStand) stands.push(o);
  });
  const adults = seats.filter(o => !o.userData.infusionSeat.pediatric);
  const children = seats.filter(o => o.userData.infusionSeat.pediatric);
  assert(adults.length === 42 && children.length === 10 && stands.length === seats.length,
    '输液区须安装42成人席、10儿童席，每席一架');
  result.adultSeats = adults.length; result.childSeats = children.length; result.stands = stands.length;
  const used = new Set();
  for (const seat of seats) {
    const pediatric = seat.userData.infusionSeat.pediatric;
    const p = seat.getWorldPosition(new THREE.Vector3());
    const pole = pediatric ? stands.find(o => o.userData.ivStand.pediatric
      && Math.hypot(o.position.x - p.x + .05, o.position.z - p.z - .73) < .01)
      : seat.children.find(o => o.userData.ivStand?.mounted);
    assert(pole && !used.has(pole), '座椅与输液架须一一对应'); used.add(pole);
    assert(Math.abs(seat.userData.infusionChair.seatHeight - (pediatric ? .365 : .465)) < .001,
      '儿童须使用较低座面');
    objects.push(seat);
    if (pediatric) objects.push(pole);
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
  ward.group.traverse(o => { if (o.userData.ivStand) wardPoles.push(o); });
  assert(wardPoles.length === 7, '三层ICU须保留7套共用床旁架');
  for (const pole of wardPoles) {
    const at = pole.getWorldPosition(new THREE.Vector3());
    const room = ward.floor.rooms.find(r => inPolygon(r, at.x, at.z));
    assert(room && pole.userData.clinicalFootprint, 'ICU共用新架须保持房内位置及真实碰撞');
    pole.traverse(mesh => {
      if (!mesh.isMesh) return;
      const position = mesh.geometry.attributes.position;
      for (let i = 0; i < position.count; i++) {
        const p = mesh.localToWorld(new THREE.Vector3().fromBufferAttribute(position, i));
        if (p.y < ward.floor.y + .005 || p.y > ward.floor.y + 1.8) continue;
        assert(!ward.collision.clear(p.x, p.z, .008, false) && inPolygon(room, p.x, p.z),
          'ICU新架轮脚与实际低位外伸须保持房内并参与碰撞'); result.wardLowVertices++;
      }
    });
    result.wardStands++;
  }
  const main = [[32, 21.2515], [30, 21.2515], [30, 15.6], [25.38, 15.6],
    [25.38, 27.0], [25.38, 15.6], [26.55, 15.6], [26.55, 13.35],
    [26.85, 13.10], [26.85, 11.0], [14, 11.0], [14, 12.11]];
  const approaches = adults.map(seat => {
    const z = seat.position.z + Math.cos(seat.rotation.y) * .88;
    return { path: [[25.38, z], [seat.position.x, z]], radius: .4 };
  }).concat(children.map(seat => {
    const x = seat.position.x + .88;
    return { path: [[26.85, 11], [x, 11], [x, seat.position.z]], radius: .235 };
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

// Focused checks of the real furnishings and their visible screen surfaces.
export async function checkWardHeadwalls(h) {
  const T = await import('/node_modules/three/build/three.module.js');
  const { patientHeadWall } = await import('/src/bed-layout.js');
  const { inPolygon } = await import('/src/geometry.js');
  const { checkRecoveryRoom } = await import('/scripts/check_recovery_room.mjs');
  const assert = (ok, message) => { if (!ok) throw Error(message); };
  const result = { ward: 0, EICU: 0, 抢救室: 0, 恢复区: 0, terminals: 0, callKeys: 0, screenRays: 0, sillUnits: 0, raisedTerminals: 0, backingSamples: 0 };
  h.scene.updateMatrixWorld(true);
  for (const index of [1, 2]) {
    const world = h.built[index], units = [], terminals = [], keys = new Set();
    world.group.traverse(o => {
      if (o.userData.bedHeadwall) units.push(o);
      if (o.userData.bedsideTerminal) terminals.push(o);
    });
    const boxes = units.map(o => new T.Box3().setFromObject(o));
    for (const [i, unit] of units.entries()) {
      const data = unit.userData.bedHeadwall, box = boxes[i];
      result[data.zone]++;
      const normal = unit.getWorldDirection(new T.Vector3());
      const origin = unit.getWorldPosition(new T.Vector3());
      assert(Math.abs((origin.x - data.wall[0]) * normal.x + (origin.z - data.wall[1]) * normal.z - .042) < .001,
        '设备带背部须固定在原墙面：' + unit.name);
      if (data.belowWindow) {
        const band = unit.children.find(o => o.userData.bedServiceBand);
        assert(new T.Box3().setFromObject(band).max.y - world.floor.y < .90, '临窗设备带不可遮住玻璃：' + unit.name);
        result.sillUnits++;
      }
      for (const t of [-.64, -.32, 0, .32, .64]) {
        const wall = patientHeadWall(world.floor, data.bed[0] + Math.cos(data.yaw) * (t + data.lateral),
          data.bed[1] - Math.sin(data.yaw) * (t + data.lateral), data.yaw);
        assert(Math.hypot(wall.x - data.wall[0] - Math.cos(data.yaw) * t,
          wall.z - data.wall[1] + Math.sin(data.yaw) * t) < .075, '设备带缺少连续背墙：' + unit.name);
        result.backingSamples++;
      }
      for (let j = i + 1; j < units.length; j++) assert(!box.intersectsBox(boxes[j]),
        '相邻床头设备带重叠：' + unit.name + ' / ' + units[j].name);
      if (data.zone !== 'ward') assert(!unit.children.some(o => o.userData.bedsideTerminal), '监护/恢复设备带不应配床头机');
    }
    for (const terminal of terminals) {
      const data = terminal.userData.bedsideTerminal, key = data.room + '-' + data.number;
      assert(!keys.has(key) && data.integratedCall, '床头机编号重复或未集成呼叫'); keys.add(key);
      let screen, call;
      terminal.traverse(o => { if (o.userData.wardBedsideScreen) screen = o; if (o.userData.wardCallButton) call = o; });
      assert(screen && call, '同一床头机内缺少屏幕或呼叫键');
      assert(screen.getWorldPosition(new T.Vector3()).y - world.floor.y > 1.2, '床头屏应高于床头板');
      if (terminal.position.y > .5) result.raisedTerminals++;
      for (const mesh of [screen, call]) {
        for (const dx of mesh === screen ? [-.09, 0, .09] : [0]) {
          const at = mesh.localToWorld(new T.Vector3(dx, 0, 0)), n = mesh.getWorldDirection(new T.Vector3());
          const hit = new T.Raycaster(at.clone().addScaledVector(n, .20), n.negate(), 0, .201)
            .intersectObject(world.group, true).find(hit => !hit.object.material.transparent);
          assert(hit?.object === mesh, '床头机屏幕/呼叫键被机壳遮挡：' + key); result.screenRays++;
        }
      }
      result.terminals++; result.callKeys++;
    }
  }
  assert(result.ward === 46 && result.EICU === 7 && result.抢救室 === 2 && result.恢复区 === 4, '逐床设备带数量不匹配：' + JSON.stringify(result));
  assert(result.terminals === 46 && result.callKeys === 46, '46张普通病床须逐床配一体机');
  assert(result.sillUnits === 12 && result.raisedTerminals === 2, '12段临窗设备带须避开窗洞，两台临窗床头机须抬高');
  result.recovery = checkRecoveryRoom(h, T, inPolygon);
  return result;
}

export async function checkWardScreens(h) {
  const T = await import('/node_modules/three/build/three.module.js');
  const { rectangle, inPolygon } = await import('/src/geometry.js');
  const { blocksOpening, openingClearances } = await import('/src/clearance.js');
  const { updateWardDisplays, wardDateTime } = await import('/src/ward-displays.js');
  const assert = (ok, message) => { if (!ok) throw Error(message); };
  const result = { entrances: 0, wardRooms: 0, displayedWardBeds: 0, screenRays: 0, wallSamples: 0, corridor: 0, clockChecks: 0, marqueeChecks: 0 };
  h.scene.updateMatrixWorld(true);
  for (const world of h.built.filter(w => w.floor.id >= 2)) {
    const displays = [], headwalls = new Map();
    world.group.traverse(o => {
      if (o.userData.wardEntranceDisplay) displays.push(o);
      if (o.userData.bedsideTerminal) {
        const d = o.userData.bedsideTerminal;
        if (!headwalls.has(d.room)) headwalls.set(d.room, []);
        headwalls.get(d.room).push(d.number);
      }
    });
    const boxes = displays.map(o => new T.Box3().setFromObject(o));
    for (const [i, display] of displays.entries()) {
      const d = display.userData.wardEntranceDisplay, n = display.getWorldDirection(new T.Vector3());
      let screen; display.traverse(o => { if (o.userData.wardEntranceScreen) screen = o; });
      assert(screen, '门口屏缺少可见屏面：' + d.id);
      const p = display.getWorldPosition(new T.Vector3()), depth = .064 * display.scale.x;
      assert(!blocksOpening(rectangle(p.x + n.x * depth / 2, p.z + n.z * depth / 2, d.width, depth, display.rotation.y), openingClearances(world.floor)),
        '门口屏侵入原门洞或门扇范围：' + d.id);
      assert(Math.hypot(p.x - d.door[0], p.z - d.door[1]) < 2.4, '屏幕离入口过远：' + d.id);
      for (const t of [-.45, 0, .45]) {
        const x = d.wall[0] + Math.cos(display.rotation.y) * d.width * t - n.x * .015;
        const z = d.wall[1] - Math.sin(display.rotation.y) * d.width * t - n.z * .015;
        assert([...world.floor.walls, ...world.floor.columns].some(poly => inPolygon(poly, x, z)), '门口屏未固定在实墙：' + d.id);
        result.wallSamples++;
      }
      for (let j = i + 1; j < displays.length; j++) assert(!boxes[i].intersectsBox(boxes[j]), '相邻入口屏发生重叠');
      for (const [x, y] of [[0, 0], [-.15, -.29], [.15, -.29], [-.15, .29], [.15, .29]]) {
        const target = screen.localToWorld(new T.Vector3(x, y, 0));
        const hit = new T.Raycaster(target.clone().addScaledVector(n, .25), n.clone().negate(), 0, .251)
          .intersectObject(world.group, true).find(hit => !hit.object.material.transparent);
        assert(hit?.object === screen, '门口屏被机壳或既有设备遮挡：' + d.id); result.screenRays++;
      }
      if (d.room) {
        assert(JSON.stringify(d.numbers) === JSON.stringify(headwalls.get(d.room)?.sort()), '门屏与床头机的房号床号不一致：' + d.room);
        result.wardRooms++; result.displayedWardBeds += d.numbers.length;
      }
      result.entrances++;
    }
  }
  assert(result.entrances === 24 && result.wardRooms === 18 && result.displayedWardBeds === 46, '门屏覆盖或床位信息不完整');
  h.built[2].group.traverse(o => {
    if (!o.userData.wardCorridorDisplay) return;
    const box = new T.Box3().setFromObject(o);
    assert(Math.abs(box.min.y - 11.30) < .002 && Math.abs(box.max.y - 12.00) < .002, '走廊屏吊装净高错误');
    o.traverse(mesh => {
      if (!mesh.isMesh || !mesh.material.userData.wardAnimation) return;
      const state = mesh.material.userData.wardAnimation, n = mesh.getWorldDirection(new T.Vector3()), p = mesh.getWorldPosition(new T.Vector3());
      const hit = new T.Raycaster(p.clone().addScaledVector(n, .25), n.negate(), 0, .251).intersectObject(o, true)[0];
      assert(hit?.object === mesh, '走廊屏屏面被外壳遮挡'); result.screenRays++;
      if (state.type === 'clock') {
        for (const now of [new Date(2026, 11, 31, 23, 59, 59), new Date(2027, 0, 1, 0, 0, 0), new Date(2026, 5, 1, 8, 30, 15)]) {
          updateWardDisplays(now, 10); assert(state.text === wardDateTime(now), '走廊屏跨日/系统校时错误'); result.clockChecks++;
        }
      } else {
        updateWardDisplays(new Date(), 1); const start = state.map.offset.x;
        updateWardDisplays(new Date(), 2); assert(state.map.offset.x !== start && state.map.repeat.x < 1, '走廊提示未连续滚动'); result.marqueeChecks++;
      }
    });
    result.corridor++;
  });
  updateWardDisplays();
  assert(result.corridor === 3, '三处走廊信息屏缺失');
  return result;
}

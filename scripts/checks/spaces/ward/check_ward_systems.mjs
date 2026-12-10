// Focused checks of the real furnishings and their visible screen surfaces.
export async function checkWardHeadwalls(h) {
  const T = await import('/node_modules/three/build/three.module.js');
  const { patientHeadWall } = await import('/src/scene/spatial/wall-mount.js');
  const { boundaryDistanceSq, inPolygon, span } = await import('/scripts/checks/shared/scene-geometry.mjs');
  const { checkRecoveryRoom } = await import('/scripts/checks/spaces/clinical/check_recovery_room.mjs');
  const { checkBedsideTracks } = await import('./check_bedside_tracks.mjs');
  const assert = (ok, message) => { if (!ok) throw Error(message); };
  const result = { ward: 0, EICU: 0, 抢救室: 0, 恢复区: 0, 成人隔离: 0, serviceModules: 0, terminals: 0, callKeys: 0, screenRays: 0,
    sillUnits: 0, sillBedGaps: [], raisedTerminals: 0, sideUnits: 0, backingSamples: 0, continuitySamples: 0, bedClearances: 0, fullWallEnds: 0, blankLength: 0,
    resuscitationWidths: [] };
  h.scene.updateMatrixWorld(true);
  for (const index of [1, 2]) {
    const world = h.built[index], units = [], terminals = [], beds = [], keys = new Set();
    world.group.traverse(o => {
      if (o.userData.bedHeadwall) units.push(o);
      if (o.userData.bedHeadwallModule) result.serviceModules++;
      if (o.userData.bedsideTerminal) terminals.push(o);
      if (o.userData.patientBed || o.userData.recovery?.role === 'bed') beds.push(o);
    });
    const boxes = units.map(o => new T.Box3().setFromObject(o));
    for (const [i, unit] of units.entries()) {
      const data = unit.userData.bedHeadwall, box = boxes[i];
      result[data.zone]++;
      if (data.sideMounted) {
        assert(['308', '309'].includes(data.room) && Math.abs(unit.position.y - 1.32) < .001, '临窗床侧设备带须保持常规高度');
        result.sideUnits++;
      }
      const normal = unit.getWorldDirection(new T.Vector3());
      const origin = unit.getWorldPosition(new T.Vector3());
      assert(Math.abs((origin.x - data.wall[0]) * normal.x + (origin.z - data.wall[1]) * normal.z - .042) < .001,
        '设备带背部须固定在原墙面：' + unit.name);
      if (data.belowWindow) {
        const band = unit.children.find(o => o.userData.bedServiceBand);
        assert(new T.Box3().setFromObject(band).max.y - world.floor.y < .90, '临窗设备带不可遮住玻璃：' + unit.name);
        result.sillUnits++;
      }
      for (const served of data.beds ?? [{ bed: data.bed }]) {
        const bed = beds.find(o => Math.hypot(o.position.x - served.bed[0], o.position.z - served.bed[1]) < .01);
        assert(bed, '设备带缺少对应病床：' + unit.name);
        const bedBox = new T.Box3().setFromObject(bed);
        // A batched-away bed has an empty group and cannot prove clearance.
        assert(data.zone !== 'ward' || !bedBox.isEmpty(), '缺少实际参与净距检查的病床模型：' + unit.name);
        if (data.zone === 'ward') {
          const size = bedBox.getSize(new T.Vector3());
          assert(bed.scale.z === 1 && Math.max(size.x, size.z) > 2.14, '病房应保留完整长度床架：' + unit.name);
        }
        let gap = Infinity;
        unit.traverse(mesh => {
          if (!mesh.isMesh) return;
          const box = new T.Box3().setFromObject(mesh);
          assert(!box.intersectsBox(bedBox), '设备带或支架与病床相交：' + unit.name);
          if (data.belowWindow && box.min.y <= bedBox.max.y && box.max.y >= bedBox.min.y
            && box.min.z <= bedBox.max.z && box.max.z >= bedBox.min.z) gap = Math.min(gap, box.min.x - bedBox.max.x);
        });
        if (data.belowWindow) {
          assert(gap >= .075 && Number.isFinite(gap), '窗下设备带与床头须保留可见净缝：' + unit.name);
          result.sillBedGaps.push({ room: data.room, bed: served.number, mm: Math.round(gap * 1000) });
        }
        result.bedClearances++;
      }
      const band = unit.children.find(o => o.userData.bedServiceBand);
      const steps = Math.ceil((data.width - .08) / .10);
      for (let i = 0; i <= steps; i++) {
        const t = (i / steps - .5) * (data.width - .08);
        const x = data.wall[0] + Math.cos(data.yaw) * t, z = data.wall[1] - Math.sin(data.yaw) * t;
        const wall = patientHeadWall(world.floor, x + normal.x * .5, z + normal.z * .5, data.yaw);
        assert(Math.hypot(wall.x - x, wall.z - z) < .075, '设备带缺少连续背墙：' + unit.name);
        result.backingSamples++;
        const point = unit.localToWorld(new T.Vector3(t, 0, .25));
        const hits = new T.Raycaster(point, normal.clone().negate(), 0, .25).intersectObject(band, true);
        assert(hits.length > 0, '连续设备带中间出现缺口：' + unit.name); result.continuitySamples++;
      }
      if (data.zone === 'ward' || data.zone === '成人隔离' || data.zone === '抢救室') {
        assert(data.fullWall && data.numbers.length >= 1 && data.width > 1.36, '同墙设备带须延伸到连续实墙两端：' + unit.name);
        const poly = world.floor.rooms.find(poly => inPolygon(poly, ...data.beds[0].bed));
        for (const side of [-1, 1]) {
          const p = unit.localToWorld(new T.Vector3(side * data.width / 2, 0, .078));
          const beyond = unit.localToWorld(new T.Vector3(side * (data.width / 2 + .045), 0, .458));
          const backing = patientHeadWall(world.floor, beyond.x, beyond.z, data.yaw);
          const windowJamb = world.floor.windows.some(window => {
            const e = span(window.a, window.b), along = (p.x - e.x) * e.dx + (p.z - e.z) * e.dz;
            const across = Math.abs((p.x - e.x) * -e.dz + (p.z - e.z) * e.dx);
            return Math.abs(Math.cos(data.yaw - e.yaw)) > .99 && Math.abs(Math.abs(along) - e.length / 2) < .026
              && across < window.depth / 2 + .14;
          });
          assert(inPolygon(poly, p.x, p.z) && (boundaryDistanceSq(poly, p.x, p.z) < .026 ** 2 || Math.abs(backing.distance - .5) > .025 || windowJamb),
            '设备带端部没有延伸到墙角或墙垛：' + unit.name); result.fullWallEnds++;
        }
        result.blankLength += data.width - data.numbers.length * 1.36;
      }
      if (data.zone === '抢救室') {
        assert(data.width > 3 && unit.children.filter(o => o.userData.bedHeadwallModule).length === 1,
          '抢救室设备带须铺满床头墙，仅在床位处安装接口');
        result.resuscitationWidths.push(data.width);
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
  assert(result.ward === 22 && result.成人隔离 === 1 && result.serviceModules === 51
    && result.EICU === 0 && result.抢救室 === 2 && result.恢复区 === 0,
    '病区设备带配置不匹配：' + JSON.stringify(result));
  assert(result.terminals === 46 && result.callKeys === 46, '46张普通病床须逐床配一体机');
  assert(result.sillUnits === 0 && result.raisedTerminals === 0 && result.sideUnits === 2,
    '两张临窗床应侧墙供气，普通病房设备带均保持常规高度');
  const pendants = [];
  h.built[2].group.traverse(o => { if (o.userData.eicuPendant) pendants.push(o); });
  assert(pendants.length === 7, 'EICU七套供气监护吊梁须保留');
  result.eicuPendants = pendants.length;
  result.recovery = checkRecoveryRoom(h, T, inPolygon);
  result.bedsideTracks = checkBedsideTracks(h, T, inPolygon);
  return result;
}

export async function checkWardScreens(h) {
  const T = await import('/node_modules/three/build/three.module.js');
  const { rectangle, inPolygon } = await import('/scripts/checks/shared/scene-geometry.mjs');
  const { blocksOpening, openingClearances } = await import('/src/scene/spatial/opening-clearance.js');
  const { updateWardDisplays, wardDateTime } = await import('/src/render/screens/ward-corridor.js');
  const { ceilingZoneAt, ceilingFittings } = await import('/src/building/ceilings/layout.js');
  const { footprintsOverlap } = await import('/src/scene/spatial/opening-clearance.js');
  const assert = (ok, message) => { if (!ok) throw Error(message); };
  const result = { entrances: 0, wardRooms: 0, roomSigns: 0, displayedWardBeds: 0, screenRays: 0, wallSamples: 0,
    corridor: 0, north: 0, south: 0, connector: 0, suspensionSamples: 0, approachRays: 0, nearApproaches: 0, clockChecks: 0, marqueeChecks: 0,
    corridorAxes: [], fittingChecks: 0 };
  h.scene.updateMatrixWorld(true);
  for (const world of h.built.filter(w => w.floor.id >= 2)) {
    const displays = [], roomSigns = [], headwalls = new Map();
    world.group.traverse(o => {
      if (o.userData.wardEntranceDisplay) displays.push(o);
      if (o.userData.wardRoomSign) roomSigns.push(o);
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
        const signs = roomSigns.filter(o => o.userData.wardRoomSign.room === d.room);
        const door = world.doors.find(o => Math.hypot(o.x - d.door[0], o.z - d.door[1]) < .02);
        assert(signs.length === 1 && signs[0].userData.sign.title === d.title
          && door?.label.startsWith(d.title + ' · '), '门牌、开门提示与门屏房号不一致：' + d.room);
        assert(signs[0].userData.roomHeaderPlaque && signs[0].position.y > 2.3,
          '病房应在门上方使用窄横牌，门侧保留护理屏：' + d.room);
        result.roomSigns++;
        result.wardRooms++; result.displayedWardBeds += d.numbers.length;
      }
      result.entrances++;
    }
  }
  assert(result.entrances === 18 && result.wardRooms === 18 && result.displayedWardBeds === 46, '门屏仅应覆盖18间普通病房');
  h.built[2].group.traverse(o => {
    if (!o.userData.wardCorridorDisplay) return;
    const world = h.built[2], at = o.getWorldPosition(new T.Vector3());
    const zone = ceilingZoneAt(3, at.x, at.z), normal = o.getWorldDirection(new T.Vector3());
    assert(zone?.kind === 'corridor' && Math.abs(normal.x * Math.cos(zone.angle ?? 0)
      + normal.z * Math.sin(zone.angle ?? 0)) > .999, '走廊屏应横跨所属通道，不能顺着另一条走廊悬挂');
    result.corridorAxes.push({ id: o.userData.wardCorridorDisplay.id, zone: zone.name, x: at.x, z: at.z, yaw: o.rotation.y });
    const box = new T.Box3().setFromObject(o);
    assert(Math.abs(box.min.y - 11.30) < .002 && Math.abs(box.max.y - 12.00) < .002, '走廊屏吊装净高错误');
    for (const t of [-.88, -.44, 0, .44, .88]) {
      const p = o.localToWorld(new T.Vector3(t, 0, 0));
      assert(world.floor.soffit.some(poly => inPolygon(poly, p.x, p.z))
        && ![...world.floor.walls, ...world.floor.columns].some(poly => inPolygon(poly, p.x, p.z)), '走廊屏缺少吊顶或与墙柱相交');
      result.suspensionSamples++;
    }
    if (Math.abs(at.z - 6.9) < .01) result.north++;
    else if (Math.abs(at.z - 15.6) < .01) result.south++;
    else if (Math.abs(at.x - 22.65) < .01 && Math.abs(o.rotation.y) < .001) result.connector++;
    else assert(false, '走廊屏未安装在所属走廊中线');
    for (const side of [-1, 1]) {
      const point = o.localToWorld(new T.Vector3(side * 1.76 * .34, world.floor.ceiling - .009, 0));
      const plate = rectangle(point.x, point.z, .10, .08, o.rotation.y);
      for (const fitting of ceilingFittings(zone)) {
        assert(!footprintsOverlap(plate, rectangle(fitting.x, fitting.z, fitting.w + .02, fitting.d + .02, fitting.yaw)),
          '走廊屏吊座与灯具或风口冲突：' + o.userData.wardCorridorDisplay.id); result.fittingChecks++;
      }
    }
    o.traverse(mesh => {
      if (!mesh.isMesh || !mesh.material.userData.wardAnimation) return;
      const state = mesh.material.userData.wardAnimation, n = mesh.getWorldDirection(new T.Vector3()), p = mesh.getWorldPosition(new T.Vector3());
      const hit = new T.Raycaster(p.clone().addScaledVector(n, .25), n.clone().negate(), 0, .251).intersectObject(o, true)[0];
      assert(hit?.object === mesh, '走廊屏屏面被外壳遮挡'); result.screenRays++;
      // The west corridor has a transverse door less than 2 m behind the
      // display. Inspect from its own corridor segment, not through a closed
      // leaf from the neighbouring segment; use the farthest clear approach.
      let visibleFrom = 0;
      for (const distance of [4, 3, 2, 1.5]) {
        const eye = p.clone().addScaledVector(n, distance); eye.y = world.floor.y + 1.67;
        if (!world.collision.clear(eye.x, eye.z, .235, false)) continue;
        const sight = p.clone().sub(eye);
        const approach = new T.Raycaster(eye, sight.clone().normalize(), 0, sight.length() + .001)
          .intersectObject(world.group, true).find(hit => !hit.object.material.transparent);
        if (approach?.object === mesh) { visibleFrom = distance; break; }
      }
      assert(visibleFrom, '走廊屏从实际通道接近时被遮挡：' + o.userData.wardCorridorDisplay.id); result.approachRays++;
      if (visibleFrom < 4) result.nearApproaches++;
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
  assert(result.corridor === 5 && result.north === 2 && result.south === 2 && result.connector === 1,
    '南北走廊各两块，医护纵向走廊一块双面吊屏');
  return result;
}

export async function checkWardStreaming(h) {
  const { updateWardDisplays, wardDateTime } = await import('/src/render/screens/ward-corridor.js');
  const assert = (ok, message) => { if (!ok) throw Error(message); };
  const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
  const states = () => {
    const result = {};
    h.built[2].group.traverseVisible(o => {
      const state = o.material?.userData.wardAnimation;
      if (state) result[state.type] = state;
    });
    return result;
  };
  const inventory = index => {
    const result = { terminals: [], entrances: [], headwalls: [], recoveryArms: 0, gasTerminals: 0 };
    h.built[index].group.traverseVisible(o => {
      if (o.userData.bedsideTerminal) result.terminals.push(o.userData.bedsideTerminal);
      if (o.userData.wardEntranceDisplay) result.entrances.push(o.userData.wardEntranceDisplay.id);
      if (o.userData.bedHeadwall) result.headwalls.push(o.userData.bedHeadwall.zone);
      if (o.userData.recovery?.role === 'pendant') result.recoveryArms++;
      if (o.userData.pendantServiceColumn && o.parent.userData.recoveryArm) result.gasTerminals++;
      if (o.userData.wardBedsideScreen || o.userData.wardEntranceScreen)
        assert(o.material.map.image.width > 1, '重载后的屏幕纹理未恢复');
    });
    return result;
  };
  await h.go(3, 29.4, 15.6, 23.2, 15.6, 9, .08);
  const before = inventory(2), old = states();
  assert(old.clock && old.marquee && before.entrances.includes('318'), '走廊信息设备未按需加载');
  const offset = old.marquee.map.offset.x;
  for (let i = 0; i < 4; i++) await nextFrame();
  assert(offset !== old.marquee.map.offset.x, '真实渲染循环未更新滚动提示');
  await h.go(2, 4.9, 36.2, 1.9, 38.4, 4.5, -.12);
  const recovery = inventory(1);
  assert(recovery.headwalls.length === 0 && recovery.entrances.length === 0 && recovery.terminals.length === 0
    && recovery.recoveryArms === 4 && recovery.gasTerminals === 8, '恢复区应加载四套短双臂及八根接口立柱');
  assert(old.clock.map.image.width === 1 && old.marquee.map.image.width === 1, '远离后吊屏纹理未释放');
  const version = old.clock.map.version;
  updateWardDisplays(new Date(2040, 0, 1));
  assert(old.clock.map.version === version, '释放后的吊屏仍注册时钟回调');
  await h.go(3, 29.4, 15.6, 23.2, 15.6, 9, .08);
  const after = inventory(2), restored = states();
  assert(restored.clock.map !== old.clock.map && restored.clock.map.image.width > 1, '返回病房后吊屏未重新生成');
  assert(JSON.stringify(before.terminals) === JSON.stringify(after.terminals), '重载后病房床头机编号改变');
  updateWardDisplays(new Date(2040, 0, 1));
  await nextFrame(); await nextFrame();
  assert(restored.clock.text === wardDateTime(new Date()), '返回后实际渲染循环未恢复本地日期时间');
  return { before: before.terminals.length, restored: after.terminals.length, recoveryArms: recovery.recoveryArms, recoveryGasTerminals: recovery.gasTerminals,
    actualMarqueeLoop: true, actualClockLoop: true, texturesReleased: true, callbacksRemoved: true, regenerated: true };
}

export async function checkWardDoorTravel(h) {
  const cases = [
    { floor: 3, door: [27.5995, 16.8], outside: [27.5995, 15.8], inside: [27.5995, 17.6] },
    { floor: 3, door: [5.781, 21.5495], outside: [6.7, 21.5495], inside: [4.8, 21.5495] },
    { floor: 3, door: [2.6245, 18.701], outside: [2.6245, 19.5], inside: [2.6245, 18.0] },
    { floor: 2, door: [4.9405, 35.399], outside: [4.9405, 34.8], inside: [4.9405, 36.3] },
    { floor: 2, door: [5.891, 38.574], outside: [6.3, 38.574], inside: [5.3, 38.574] },
  ];
  const result = { routes: cases.length, modes: 2, crossings: 0, steps: 0 };
  try {
    for (const mode of ['manual', 'auto']) for (const route of cases) {
      await h.go(route.floor, ...route.outside, ...route.inside);
      const world = h.built[route.floor - 1], p = h.player.position;
      const doors = world.doors.filter(d => Math.hypot(d.x - route.door[0], d.z - route.door[1]) < 2.4);
      for (const d of doors) { d.hold = 0; d.update(10, null, 'manual'); }
      for (const target of [route.inside, route.outside]) {
        h.player.keys.add('KeyW'); h.player.keyDeadline = Infinity;
        const max = Math.ceil(Math.hypot(p.x - target[0], p.z - target[1]) / .025) + 200;
        for (let i = 0; i < max; i++) {
          const left = Math.hypot(p.x - target[0], p.z - target[1]); if (left < .0001) break;
          const dt = Math.min(.025, left) / 1.72;
          h.player.yaw = Math.atan2(p.x - target[0], p.z - target[1]);
          for (const d of doors) { if (mode === 'manual' && Math.hypot(p.x - d.x, p.z - d.z) < d.range) d.activate(); d.update(dt, p, mode); }
          h.player.speed = 1.72; h.player.update(dt, world.collision, false); result.steps++;
        }
        if (Math.hypot(p.x - target[0], p.z - target[1]) > .001) throw Error('病房设备旁入口通行受阻：' + [mode, route.floor, ...target]);
        result.crossings++;
      }
      h.player.resetInput();
    }
  } finally { h.player.resetInput(); }
  return result;
}

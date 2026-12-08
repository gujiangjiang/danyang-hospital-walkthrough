// Runs against the installed scene in check_browser.mjs. Door-local clearance
// alone cannot detect a desk, couch or stool cutting a room into two islands.
export function checkClinicRoutes(h, { inPolygon, boundaryDistanceSq }) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const cases = [
    ['急诊妇科', 1, '妇产科值班室', [-.15, 8.70, 7.35, 11.80]],
    ['心电图室', 1, '心电科值班室', [-.15, 11.99, 7.35, 15.13]],
    ['急诊口腔科', 1, '口腔科值班室', [-.15, 15.30, 7.35, 18.61]],
    ['胸痛卒中', 1, '胸痛卒中科值班室', [-.15, 18.80, 7.35, 22.60]],
    ['急诊眼科', 1, '眼科值班室', [-.15, 22.90, 7.35, 26.15]],
    ['急诊耳鼻喉科', 1, '耳鼻喉科值班室', [-.15, 26.35, 7.35, 29.60]],
    ['清创室', 1, null, [-.15, 29.80, 7.35, 32.61], [4.90, 31.70]],
    ['急诊创伤科', 1, '创伤科值班室', [-.15, 32.80, 7.35, 35.41]],
    ['急诊综合科', 1, null, [-.15, 35.60, 7.35, 39.40], [4.70, 38.36]],
    ['超声科', 1, null, [13.04, 7.20, 17.20, 12.32], [16.24, 10.69]],
    ['急诊儿科', 2, '儿科值班室', [-1.70, 18.68, 7.35, 22.60]],
  ];
  const result = { clinics: 0, staffRooms: 0, workstations: 0, bedSides: 0,
    wardrobeFronts: 0, fixtureApproaches: 0, wideAisles: 0, doorModes: 0, walkingSamples: 0, routes: [] };
  // Player radius is .235 m; plan with a small margin so a path never relies
  // on floating-point tangency to a desk or stool.
  const radius = .24, step = .04;

  for (const [name, level, dutyName, bounds, internal] of cases) {
    const world = h.built[level - 1], { floor, group, collision, doors } = world;
    const audit = group.children.find(child => child.userData.furnitureClearance).userData.furnitureClearance;
    // Include the actual offset footprint of equipment, notably the dental
    // lamp/console: the nominal collision rectangle can be smaller than it.
    const footprints = audit.placed.map(({ name: item, polygon }) => {
      assert(polygon.length >= 3 && polygon.every(point => point.length === 2 && point.every(Number.isFinite)),
        `家具占地坐标无效：${item}`);
      return [polygon];
    });
    const clear = (x, z, r = radius) => collision.clear(x, z, r, false)
      && footprints.every(poly => !inPolygon(poly, x, z) && boundaryDistanceSq(poly, x, z) >= r ** 2);
    const segment = (a, b, test = clear) => {
      const count = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .02));
      for (let i = 0; i <= count; i++) if (!test(a[0] + (b[0] - a[0]) * i / count,
        a[1] + (b[1] - a[1]) * i / count)) return false;
      return true;
    };
    const entry = doors.find(door => door.label === `${name} · 开门`
      && (name === '超声科' ? door.z < 8.20 : door.x > 5.95));
    const duty = floor.staffRooms.find(room => room.name === dutyName);
    const staffDoor = duty && doors.find(door => door.label === `${dutyName} · 开门`);
    assert(entry && (!dutyName || staffDoor), `缺少完整诊室入口：${name}`);
    const start = name === '超声科' ? [entry.x, entry.z - .75] : [7.10, entry.z];
    assert(clear(...start), `诊室走廊起点被占用：${name}`);

    const [left, north, right, south] = bounds;
    const nx = Math.ceil((right - left) / step) + 1, nz = Math.ceil((south - north) / step) + 1;
    const pos = i => [left + i % nx * step, north + Math.floor(i / nx) * step];
    const previous = new Int32Array(nx * nz).fill(-1), visited = new Uint8Array(nx * nz);
    // Connect exact endpoints to a nearby clear grid point; rounding alone
    // incorrectly rejects the narrow CAD bed-side aisle in the staff rooms.
    const nearby = point => {
      const x = Math.round((point[0] - left) / step), z = Math.round((point[1] - north) / step);
      const indices = [];
      for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
        if (x + dx < 0 || x + dx >= nx || z + dz < 0 || z + dz >= nz) continue;
        const i = x + dx + (z + dz) * nx;
        if (segment(point, pos(i))) indices.push(i);
      }
      return indices.sort((a, b) => Math.hypot(pos(a)[0] - point[0], pos(a)[1] - point[1])
        - Math.hypot(pos(b)[0] - point[0], pos(b)[1] - point[1]));
    };
    const root = nearby(start)[0];
    assert(root !== undefined, `无法进入诊室路线网格：${name}`);
    const queue = [root]; visited[root] = 1;
    for (let head = 0; head < queue.length; head++) {
      const i = queue[head], x = i % nx, z = Math.floor(i / nx);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (x + dx < 0 || x + dx >= nx || z + dz < 0 || z + dz >= nz) continue;
        const next = i + dx + dz * nx;
        if (visited[next]) continue;
        visited[next] = 1;
        if (segment(pos(i), pos(next))) { previous[next] = i; queue.push(next); }
      }
    }
    const reachable = point => clear(...point) && nearby(point).some(i => i === root || previous[i] !== -1);
    const path = point => {
      assert(reachable(point), `家具截断走廊至目标的完整路线：${name} → ${point.join(',')}`);
      const end = nearby(point).find(i => i === root || previous[i] !== -1), route = [];
      for (let i = end; i !== -1; i = previous[i]) route.push(pos(i));
      return [start, ...route.reverse(), point];
    };
    const destination = duty?.anchor ?? internal;
    const route = path(destination);
    const wideAisle = name === '急诊妇科'
      ? [[5.4, entry.z], [4.4, 10.9], [3.25, 10.9], [3.13, 10.965], [2.65, staffDoor.z], [2.05, staffDoor.z]]
      : name === '急诊口腔科'
        ? [[5.4, entry.z], [5.08, entry.z], [5.08, 18.12], [2.05, 18.12], [2.05, staffDoor.z]] : null;
    if (wideAisle) {
      for (let i = 1; i < wideAisle.length; i++) assert(segment(wideAisle[i - 1], wideAisle[i],
        (x, z) => clear(x, z, .4)), `诊室至值班门前须有连续0.80米净宽：${name}`);
      result.wideAisles++;
    }
    if (duty) {
      const [x, z, heading] = duty.bed, yaw = heading * Math.PI / 180;
      const side = level === 2 ? x + .72 : 1.08;
      assert(reachable([side, z]), `无法从诊室走到值班床侧：${dutyName}`);
      result.bedSides++;
      // Reach the cabinet bank's working face through the clear bed-side
      // aisle. A module directly beyond a bed need not have its own walkway.
      const cabinetFronts = duty.wardrobe.flatMap(([a, b, back, depth]) =>
        Array.from({ length: 9 }, (_, i) => [a + (b - a) * (i + 1) / 10,
          back - Math.cos(yaw) * (depth + .26)]));
      assert(cabinetFronts.some(reachable), `衣柜正面无法走到：${dutyName}`);
      result.wardrobeFronts++;
      result.staffRooms++;
    }
    const chairs = [];
    group.traverse(item => { if (item.name === `${name} · 工位椅`) chairs.push(item); });
    for (const chair of chairs) {
      const centre = [chair.position.x, chair.position.z];
      let accessible = false;
      for (let i = 0; i < 32 && !accessible; i++) {
        const a = i * Math.PI / 16, dx = Math.cos(a), dz = Math.sin(a);
        const stand = [centre[0] + dx * .65, centre[1] + dz * .65];
        const edge = [centre[0] + dx * .54, centre[1] + dz * .54];
        accessible = reachable(stand) && segment(stand, edge);
      }
      assert(accessible, `工位椅被家具封在诊桌后：${name}`);
      result.workstations++;
    }

    // A parked trolley can leave the main aisle clear yet be trapped behind
    // a couch. Each treatment fixture needs a reachable position at its edge.
    for (const item of audit.placed.filter(item => item.name.startsWith(`${name} · `)
      && !/诊桌|工位椅/.test(item.name))) {
      const ring = item.polygon;
      let accessible = false;
      for (let i = 0; i < ring.length && !accessible; i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length];
        const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
        for (const t of [.15, .35, .5, .65, .85]) {
          if (reachable([a[0] + dx * t + dz / length * .26, a[1] + dz * t - dx / length * .26])) {
            accessible = true;
            break;
          }
        }
      }
      assert(accessible, `诊疗设备旁无法站立或取用：${item.name}`);
      result.fixtureApproaches++;
    }

    for (const mode of ['manual', 'auto']) {
      const operated = [entry, staffDoor].filter(Boolean);
      for (const door of operated) {
        door.hold = 0; door.update(1, null, 'manual');
        assert(!collision.clear(door.x, door.z), `关闭的门应保留碰撞：${name}`);
        const observer = { x: door.x + (door === entry && name === '超声科' ? 0 : .65),
          z: door.z - (door === entry && name === '超声科' ? .65 : 0) };
        if (mode === 'manual') door.activate();
        door.update(.5, observer, mode);
        assert(door.open === 1, `完整通行路线无法开门：${name} / ${mode}`);
      }
      // Exercise the real Player movement, including each turn and the return
      // trip. Teleport only to the corridor at the start of each test route.
      for (const points of [route, [...route].reverse()]) {
        h.go(level, ...points[0], ...points[1]);
        const player = h.player;
        for (const next of points.slice(1)) {
          const p = player.position, distance = Math.hypot(p.x - next[0], p.z - next[1]);
          if (distance < 1e-7) continue;
          player.yaw = Math.atan2(p.x - next[0], p.z - next[1]);
          player.keys.add('KeyW'); player.keyDeadline = Infinity;
          const count = Math.ceil(distance / .025);
          for (let i = 0; i < count; i++) {
            const dt = distance / count / 1.72;
            for (const door of operated) {
              if (mode === 'manual' && Math.hypot(p.x - door.x, p.z - door.z) < door.range && door.canReach(p))
                door.activate();
              door.update(dt, p, mode);
            }
            player.speed = 1.72;
            player.update(dt, collision, false);
            assert(clear(p.x, p.z), `行走进入家具实体：${name} / ${mode}`);
            result.walkingSamples++;
          }
          assert(Math.hypot(p.x - next[0], p.z - next[1]) < .001,
            `真实移动被挡住：${name} / ${mode} → ${next.join(',')}（实际 ${p.x},${p.z}）`);
        }
        player.resetInput();
      }
      for (const door of operated) { door.hold = 0; door.update(1, null, 'manual'); }
      result.doorModes++;
    }
    result.routes.push({ name, target: dutyName ?? '诊室内部', points: route.length });
    result.clinics++;
  }
  assert(result.clinics === 11 && result.staffRooms === 8 && result.workstations === 13
    && result.fixtureApproaches === 30, '完整路线检查须覆盖11间诊室、8间值班室、13个电脑工位和30项诊疗陈设的使用位置');
  return result;
}

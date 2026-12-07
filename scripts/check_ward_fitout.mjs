export async function checkWardStorage(h) {
  const T = await import('/node_modules/three/build/three.module.js');
  const { inPolygon, rectangle } = await import('/src/geometry.js');
  const { blocksOpening, openingClearances } = await import('/src/clearance.js');
  const layouts = (await import('/src/ward-storage.json')).default;
  const assert = (ok, text) => { if (!ok) throw Error(text); };
  const world = h.built[2], cabinets = [], heads = [], beds = [];
  world.group.updateMatrixWorld(true);
  world.group.traverse(o => {
    if (o.userData.wardStorage) cabinets.push(o);
    if (o.userData.bedHeadwall) heads.push(o);
    if (o.userData.patientBed) beds.push(o);
  });
  const result = { banks: 0, bays: 0, rooms: 0, lowBanks: 0, boundarySamples: 0, wallSamples: 0, fronts: 0 };
  assert(cabinets.length === layouts.length, '原图病房柜列缺失或重复');
  for (const layout of layouts) {
    const bank = cabinets.filter(o => o.userData.wardStorage.id === layout.id);
    assert(bank.length === 1, '柜列编号不唯一：' + layout.id);
    const item = bank[0], d = item.userData.wardStorage, n = item.getWorldDirection(new T.Vector3());
    const box = new T.Box3().setFromObject(item);
    assert(!blocksOpening(rectangle(item.position.x, item.position.z, d.width, d.depth, item.rotation.y), openingClearances(world.floor)),
      '柜列侵入原图入口或门扇：' + layout.id);
    const poly = world.floor.rooms.find(poly => inPolygon(poly, item.position.x, item.position.z));
    for (const x of [box.min.x, box.max.x]) for (const z of [box.min.z, box.max.z]) {
      assert(poly && inPolygon(poly, x, z), '柜列越过原图房间边界：' + layout.id); result.boundarySamples++;
    }
    for (const t of [-.46, 0, .46]) {
      const x = d.wall[0] + Math.cos(item.rotation.y) * d.width * t - n.x * .012;
      const z = d.wall[1] - Math.sin(item.rotation.y) * d.width * t - n.z * .012;
      assert([...world.floor.walls, ...world.floor.columns].some(poly => inPolygon(poly, x, z)), '柜列背部没有实墙：' + layout.id);
      result.wallSamples++;
    }
    for (const other of [...heads, ...beds, ...cabinets.filter(o => o !== item)]) other.traverse(mesh => {
      if (mesh.isMesh) assert(!new T.Box3().setFromObject(mesh).intersectsBox(box), '柜列与床体、设备带或其他柜子相交：' + layout.id);
    });
    const front = item.position.clone().addScaledVector(n, .64);
    assert(world.collision.clear(front.x, front.z, .235, false), '柜子正面缺少使用空间：' + layout.id); result.fronts++;
    assert(item.userData.staffWardrobe && Math.ceil(d.width / .58) === layout.bays, '柜门数量未匹配CAD柜格：' + layout.id);
    result.banks++; result.bays += d.bays; if (d.height < 1) result.lowBanks++;
  }
  result.rooms = new Set(cabinets.map(o => o.userData.wardStorage.room)).size;
  assert(result.rooms === 18 && result.banks === 19 && result.bays === 46, '病房柜列总量错误');
  return result;
}

export async function checkWardBathrooms(h) {
  const T = await import('/node_modules/three/build/three.module.js');
  const { inPolygon, rectangle, span } = await import('/src/geometry.js');
  const { blocksOpening, openingClearances } = await import('/src/clearance.js');
  const layouts = (await import('/src/ward-bathrooms.json')).default;
  const assert = (ok, text) => { if (!ok) throw Error(text); };
  const world = h.built[2], fixtures = [], finishes = [];
  world.group.updateMatrixWorld(true);
  world.group.traverse(o => {
    if (o.userData.wardBathroom) fixtures.push(o);
    assert(!o.name.includes('盥洗前区 · 室内陈设'), '病房盥洗前区重复生成通用洗手台：' + o.name);
  });
  const result = { toilets: 0, showers: 0, traps: 0, newBasins: 0, retainedBasins: 0, mirrors: 0,
    fixtureBoundarySamples: 0, tiledRooms: 0, tilePanels: 0, windowPanels: 0, tileSamples: 0, inventory: [] };
  for (const layout of layouts) {
    const items = fixtures.filter(o => o.userData.wardBathroom.id === layout.id);
    for (const [role, count, key] of [['坐便器', layout.toilet ? 1 : 0, 'toilets'], ['淋浴', 1, 'showers'],
      ['地漏', 1, 'traps'], ['洗手盆', layout.basin.new ? 1 : 0, 'newBasins'], ['镜子', 1, 'mirrors']]) {
      assert(items.filter(o => o.userData.wardBathroom.role === role).length === count, '卫生间设备缺失或重复：' + layout.id + '/' + role);
      result[key] += count;
    }
    if (!layout.basin.new) {
      const basins = []; world.group.traverse(o => {
        if (o.userData.fixtureMount === 'wall' && o.name.startsWith('图纸圆形洗手池')
          && Math.hypot(o.position.x - layout.basin.at[0], o.position.z - layout.basin.at[1]) < .003) basins.push(o);
      });
      assert(basins.length === 1, '原图已有洗手盆丢失或重复：' + layout.id); result.retainedBasins++;
    }
    const poly = world.floor.rooms.find(p => inPolygon(p, ...layout.anchor));
    assert(world.floor.districts.some(d => d.poly === poly && d.kind === 'wc'), '卫生间没有独立地砖分区：' + layout.id);
    for (const item of items) {
      const d = item.userData.wardBathroom, box = new T.Box3().setFromObject(item);
      const room = d.role === '洗手盆' || d.role === '镜子'
        ? world.floor.rooms.find(p => inPolygon(p, ...layout.basin.at)) : poly;
      item.traverse(mesh => {
        if (!mesh.isMesh) return;
        const positions = mesh.geometry.attributes.position;
        for (let i = 0; i < positions.count; i++) {
          const p = mesh.localToWorld(new T.Vector3().fromBufferAttribute(positions, i));
          assert(inPolygon(room, p.x, p.z), '卫浴设备越过房间或墙面：' + layout.id + '/' + d.role); result.fixtureBoundarySamples++;
        }
      });
      if (['坐便器', '洗手盆'].includes(d.role)) {
        const size = d.role === '坐便器' ? [.43, .70] : [.476, .383];
        assert(!blocksOpening(rectangle(item.position.x, item.position.z, ...size, item.rotation.y), openingClearances(world.floor)),
          '洁具占用门洞及入口操作空间：' + layout.id);
      }
    }
  }
  assert(result.toilets === 17 && result.showers === 18 && result.newBasins === 10 && result.retainedBasins === 8, '病房卫浴数量不匹配');
  for (const world of h.built.slice(0, 3)) {
    const sanitary = [], tiled = [];
    world.group.updateMatrixWorld(true);
    world.group.traverse(o => {
      if (o.userData.bathroomFinish) { finishes.push(o); tiled.push(o); }
      const d = o.userData;
      if (d.restroomFixture && !['basin', 'urinal'].includes(d.restroomFixture.kind) || d.privateRestroom
        || d.changingBathroom?.role === '蹲式厕位' || d.dsaSupport?.role === 'toilet' || d.wardBathroom?.role === '坐便器') sanitary.push(o);
    });
    const expected = [6, 13, 33][world.floor.id - 1];
    assert(sanitary.length === expected, '全楼卫生间洁具覆盖数不正确：' + world.floor.id + 'F/' + sanitary.length);
    // Follow the actual door links for public toilets whose label is in the
    // anteroom. A fixture in an unrelated room does not count as coverage.
    const rooms = world.floor.rooms, adjacency = rooms.map(() => new Set());
    for (const door of world.floor.doors) {
      const e = span(door.a, door.b), offset = door.depth / 2 + .18;
      const sides = [-1, 1].map(side => rooms.findIndex(p => inPolygon(p, e.x - e.dz * offset * side, e.z + e.dx * offset * side)));
      if (sides.every(i => i >= 0)) { adjacency[sides[0]].add(sides[1]); adjacency[sides[1]].add(sides[0]); }
    }
    const occupied = new Set(sanitary.map(o => { const p = o.getWorldPosition(new T.Vector3()); return rooms.findIndex(r => inPolygon(r, p.x, p.z)); }));
    let covered = 0;
    for (const district of world.floor.districts.filter(d => d.kind === 'wc' && d.poly)) {
      const start = rooms.indexOf(district.poly), visited = new Set([start]); let frontier = [start];
      for (let i = 0; i < 2; i++) { frontier = frontier.flatMap(j => [...adjacency[j]].filter(k => !visited.has(k))); frontier.forEach(j => visited.add(j)); }
      assert([...visited].some(j => occupied.has(j)), '卫生间区域仍无厕位：' + world.floor.id + '/' + district.name);
      assert(tiled.some(o => o.userData.bathroomFinish.poly === district.poly), '卫生间墙面仍未装修：' + district.name); covered++;
    }
    result.inventory.push({ floor: world.floor.id, toilets: sanitary.length, coveredDistricts: covered, tiledRooms: tiled.length });
  }
  for (const finish of finishes) {
    const d = finish.userData.bathroomFinish, floor = h.built[d.floor - 1].floor;
    assert(d.panels > 0, '卫生间墙砖没有生成：' + d.name);
    for (const run of d.runs) {
      // Every panel is inside its own room, and door cut-outs remain empty.
      for (const t of [-.45, 0, .45]) {
        const x = run.x + Math.cos(run.yaw) * run.width * t, z = run.z - Math.sin(run.yaw) * run.width * t;
        assert(inPolygon(d.poly, x, z), '墙砖越过卫生间边界：' + d.name);
        for (const door of floor.doors) {
          const e = span(door.a, door.b), along = (x - e.x) * e.dx + (z - e.z) * e.dz;
          const across = Math.abs((x - e.x) * -e.dz + (z - e.z) * e.dx);
          assert(!(Math.abs(along) < e.length / 2 - .015 && across < door.depth / 2 + .025), '墙砖封住原有门洞：' + d.name);
        }
        for (const window of floor.windows) {
          const e = span(window.a, window.b), along = (x - e.x) * e.dx + (z - e.z) * e.dz;
          const across = Math.abs((x - e.x) * -e.dz + (z - e.z) * e.dx);
          if (Math.abs(Math.cos(run.yaw - e.yaw)) > .98 && Math.abs(along) < e.length / 2 && across < window.depth / 2 + .08)
            assert(run.top <= .84, '墙砖封住原窗：' + d.name);
        }
        result.tileSamples++;
      }
    }
    result.tiledRooms++; result.tilePanels += d.panels; result.windowPanels += d.windowPanels;
  }
  return result;
}

export async function checkWardBathroomTravel(h) {
  const { inPolygon, span } = await import('/src/geometry.js');
  const layouts = (await import('/src/ward-bathrooms.json')).default;
  const result = { routes: 0, modes: 2, crossings: 0, steps: 0 };
  try {
    for (const mode of ['manual', 'auto']) for (const layout of layouts) {
      await h.go(3, ...layout.anchor, ...layout.basin.at);
      const world = h.built[2], poly = world.floor.rooms.find(p => inPolygon(p, ...layout.anchor));
      const candidates = world.floor.doors.map(source => {
        const e = span(source.a, source.b);
        const door = world.doors.find(d => Math.hypot(d.x - e.x, d.z - e.z) < .002);
        return { door, e, distance: Math.hypot(e.x - layout.anchor[0], e.z - layout.anchor[1]) };
      }).filter(({ door, e }) => door && [-1, 1].some(side => inPolygon(poly, e.x - e.dz * .25 * side, e.z + e.dx * .25 * side)))
        .sort((a, b) => a.distance - b.distance);
      let route;
      for (const { door, e } of candidates) {
        for (const offset of [0, -.04, .04]) for (const distance of [.35, .40, .45, .50, .60]) {
          const ends = [-1, 1].map(side => [e.x + e.dx * offset - e.dz * distance * side, e.z + e.dz * offset + e.dx * distance * side]);
          if (ends.filter(p => inPolygon(poly, ...p)).length !== 1) continue;
          let clear = true;
          for (let i = 0; i <= 40; i++) {
            const x = ends[0][0] + (ends[1][0] - ends[0][0]) * i / 40;
            const z = ends[0][1] + (ends[1][1] - ends[0][1]) * i / 40;
            if (!world.collision.clear(x, z, .235, false)) { clear = false; break; }
          }
          if (clear) { route = { door, inside: ends.find(p => inPolygon(poly, ...p)), outside: ends.find(p => !inPolygon(poly, ...p)) }; break; }
        }
        if (route) break;
      }
      if (!route) throw Error('卫生间入口没有连续可步行通路：' + layout.id);
      await h.go(3, ...route.outside, ...route.inside);
      const p = h.player.position;
      const doors = world.doors.filter(d => Math.hypot(d.x - route.door.x, d.z - route.door.z) < 1.7);
      for (const door of doors) { door.hold = 0; door.update(10, null, 'manual'); }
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
        if (Math.hypot(p.x - target[0], p.z - target[1]) > .001) throw Error('卫生间实际穿门受阻：' + layout.id + '/' + mode);
        result.crossings++;
      }
      h.player.resetInput();
      if (mode === 'manual') result.routes++;
    }
  } finally { h.player.resetInput(); }
  return result;
}

export async function checkWardStorage(h) {
  const T = await import('/node_modules/three/build/three.module.js');
  const { inPolygon, rectangle } = await import('/scripts/checks/shared/scene-geometry.mjs');
  const { blocksOpening, openingClearances } = await import('/src/scene/spatial/opening-clearance.js');
  const { WARD_ROOMS, wardBedRows } = await import('/src/spaces/ward/layout.js');
  const layouts = (await import('/src/spaces/ward/storage/layouts.json')).default;
  const assert = (ok, text) => { if (!ok) throw Error(text); };
  const world = h.built[2], cabinets = [], heads = [], beds = [], bedside = [];
  const clearances = openingClearances(world.floor);
  world.group.updateMatrixWorld(true);
  world.group.traverse(o => {
    if (o.userData.wardStorage) cabinets.push(o);
    if (o.userData.bedHeadwall) heads.push(o);
    if (o.userData.patientBed) beds.push(o);
    if (o.userData.bedsideCabinet?.room) bedside.push(o);
  });
  const result = { banks: 0, bays: 0, rooms: 0, lowBanks: 0, boundarySamples: 0, wallSamples: 0, fronts: 0, bedside: 0, cabinetRows: [] };
  assert(cabinets.length === layouts.length, '原图病房柜列缺失或重复');
  for (const layout of layouts) {
    const bank = cabinets.filter(o => o.userData.wardStorage.id === layout.id);
    assert(bank.length === 1, '柜列编号不唯一：' + layout.id);
    const item = bank[0], d = item.userData.wardStorage, n = item.getWorldDirection(new T.Vector3());
    const box = new T.Box3().setFromObject(item);
    assert(!blocksOpening(rectangle(item.position.x, item.position.z, d.width, d.depth, item.rotation.y), clearances),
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
  const boxes = new Map([...beds, ...cabinets, ...bedside].map(item => [item, new T.Box3().setFromObject(item)]));
  for (const room of WARD_ROOMS) {
    const poly = world.floor.rooms.find(poly => inPolygon(poly, room.beds[0].x, room.beds[0].z));
    const items = bedside.filter(o => o.userData.bedsideCabinet.room === room.code);
    assert(items.length === room.beds.length, '病房未逐床安装床头柜：' + room.code);
    for (const info of room.beds) {
      const matches = items.filter(o => o.userData.bedsideCabinet.number === info.number);
      assert(matches.length === 1, '床头柜床号缺失或重复：' + room.code + '/' + info.number);
      const item = matches[0], box = boxes.get(item), { doors, drawers } = item.userData.bedsideCabinet;
      assert(!box.isEmpty() && doors === 1 && drawers === 1 && Math.abs(box.min.y - world.floor.y) < .005,
        '床头柜必须为落地单门抽屉型号：' + item.name);
      for (const x of [box.min.x, box.max.x]) for (const z of [box.min.z, box.max.z])
        assert(inPolygon(poly, x, z), '床头柜越过病房边界：' + item.name);
      const footprint = rectangle((box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2,
        box.max.x - box.min.x, box.max.z - box.min.z);
      assert(!blocksOpening(footprint, clearances), '床头柜侵入门洞：' + item.name);
      assert([...boxes].every(([other, bounds]) => other === item || !bounds.intersectsBox(box)),
        '床头柜与床或相邻柜相交：' + item.name);
      for (const head of heads.filter(o => o.userData.bedHeadwall.room === room.code)) head.traverse(mesh => {
        if (mesh.isMesh) assert(!new T.Box3().setFromObject(mesh).intersectsBox(box), '床头柜与设备带相交：' + item.name);
      });
      result.bedside++;
    }
    for (const row of wardBedRows(room)) {
      const placements = row.map(info => {
        const bed = beds.find(o => o.userData.patientBed?.room === room.code && o.userData.patientBed.number === info.number);
        const cabinet = items.find(o => o.userData.bedsideCabinet.number === info.number);
        const dx = cabinet.position.x - bed.position.x, dz = cabinet.position.z - bed.position.z;
        const offset = dx * Math.cos(bed.rotation.y) - dz * Math.sin(bed.rotation.y);
        assert(Math.abs(Math.abs(offset) - .745) < .001, '床头柜须位于所属床位侧边：' + cabinet.name);
        return { number: info.number, side: Math.sign(offset) };
      });
      assert(new Set(placements.map(o => o.side)).size === 1, '同排床头柜不得逐床换边：' + room.code);
      result.cabinetRows.push({ room: room.code, beds: placements.map(o => o.number), side: placements[0].side });
    }
  }
  assert(result.bedside === 46, '46张普通病床均须配置新床头柜');
  return result;
}

export async function checkWardBathrooms(h) {
  const T = await import('/node_modules/three/build/three.module.js');
  const { inPolygon, rectangle, span } = await import('/scripts/checks/shared/scene-geometry.mjs');
  const { blocksOpening, openingClearances } = await import('/src/scene/spatial/opening-clearance.js');
  const { WARD_ROOMS } = await import('/src/spaces/ward/layout.js');
  const layouts = (await import('/src/spaces/ward/patient-bathroom/layout.json')).default;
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
    assert(items.filter(o => o.userData.toiletGrabRails).length === (layout.toilet ? 1 : 0),
      '普通病房扶手缺失或重复：' + layout.id);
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
      const limits = world.floor.finishRooms[world.floor.rooms.indexOf(room)];
      item.traverse(mesh => {
        if (!mesh.isMesh) return;
        const positions = mesh.geometry.attributes.position;
        for (let i = 0; i < positions.count; i++) {
          const p = mesh.localToWorld(new T.Vector3().fromBufferAttribute(positions, i));
          assert(limits.some(polygon => inPolygon(polygon, p.x, p.z)), '卫浴设备越过房间或墙面：' + layout.id + '/' + d.role);
          result.fixtureBoundarySamples++;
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
  result.anterooms = [];
  const { MAT } = await import('/src/render/materials/palette.js');
  const { finish: surfaces } = await import('/src/render/materials/finishes.js');
  const basinLocations = [...world.floor.washbasins, ...world.floor.basinBanks].map(basin => basin.at)
    .concat(layouts.map(layout => layout.basin.at));
  for (const ante of world.floor.districts.filter(d => d.wardBathroomAnte)) {
    const wet = basinLocations.some(at => inPolygon(ante.poly, ...at));
    const tiled = []; world.group.traverse(o => { if (o.userData.bathroomFinish?.poly === ante.poly) tiled.push(o); });
    assert(tiled.length === Number(wet), '盥洗前区未按实际洗手设备区分墙砖：' + ante.wardBathroomAnte);
    const hit = new T.Raycaster(new T.Vector3(ante.x, world.floor.y + .02, ante.z), new T.Vector3(0, -1, 0), 0, .03)
      .intersectObject(world.group, true)[0];
    assert(hit?.object.material === (wet ? MAT.tileFloor : surfaces.warmVinyl), '盥洗前区地面饰面不符合实际用途：' + ante.wardBathroomAnte);
    result.anterooms.push({ id: ante.wardBathroomAnte, wet, wallTiles: tiled.length });
  }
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
    if (world.floor.id === 3) {
      const east = { 308: 'east-upper', 309: 'east-upper', 310: 'east-middle', 311: 'east-lower' };
      for (const ward of WARD_ROOMS) {
        const bed = ward.beds[0], start = rooms.findIndex(p => inPolygon(p, bed.x, bed.z));
        const layout = layouts.find(b => b.id === (east[ward.code] ?? ward.code));
        const target = rooms.findIndex(p => inPolygon(p, ...layout.anchor));
        assert(occupied.has(target) && [...adjacency[start]].some(cell => cell === target || adjacency[cell].has(target)),
          '病房没有通往对应患者卫生间的原门洞：' + ward.code);
      }
      result.wardRoomsCovered = WARD_ROOMS.length;
    }
    result.inventory.push({ floor: world.floor.id, toilets: sanitary.length, coveredDistricts: covered, tiledRooms: tiled.length });
  }
  const { windowProfile } = await import('/src/building/openings/window-assemblies.js');
  for (const finish of finishes) {
    const d = finish.userData.bathroomFinish, floor = h.built[d.floor - 1].floor;
    assert(d.panels > 0, '卫生间墙砖没有生成：' + d.name);
    for (const run of d.runs) {
      // Every panel is inside its own room, and door cut-outs remain empty.
      for (const t of [-.45, 0, .45]) {
        const x = run.x + Math.cos(run.yaw) * run.width * t, z = run.z - Math.sin(run.yaw) * run.width * t;
        assert(d.polygons.some(poly => inPolygon(poly, x, z)), '墙砖越过卫生间完成面界线：' + d.name);
        for (const door of floor.doors) {
          const e = span(door.a, door.b), along = (x - e.x) * e.dx + (z - e.z) * e.dz;
          const across = Math.abs((x - e.x) * -e.dz + (z - e.z) * e.dx);
          assert(!(Math.abs(along) < e.length / 2 - .015 && across < door.depth / 2 + .025), '墙砖封住原有门洞：' + d.name);
        }
        for (const window of floor.windows) {
          const e = span(window.a, window.b), along = (x - e.x) * e.dx + (z - e.z) * e.dz;
          const across = Math.abs((x - e.x) * -e.dz + (z - e.z) * e.dx);
          if (Math.abs(Math.cos(run.yaw - e.yaw)) > .998 && Math.abs(along) < e.length / 2 - .012
            && Math.abs(across - window.depth / 2) < .021) {
            const { low, high } = windowProfile(floor, window);
            assert(run.top <= low + .005 || run.bottom >= high, '墙砖封住原窗：' + d.name);
          }
        }
        result.tileSamples++;
      }
    }
    result.tiledRooms++; result.tilePanels += d.panels; result.windowPanels += d.windowPanels;
  }
  // 建筑15 WALL-增加31464/31479从z=13.318起保留102mm短墙。
  // 旧墙砖还盖住台阶和这面短墙之间的原窗，须核对两侧实际射线。
  const westRestroom = h.built[1];
  result.westRestroomWindowRays = 0;
  for (const z of [13.283, 13.291, 13.304, 13.312]) for (const y of [1.08, 1.52, 2.13]) {
    for (const side of [-1, 1]) {
      const from = new T.Vector3(-1.80 + side * .33, westRestroom.floor.y + y, z);
      const hits = new T.Raycaster(from, new T.Vector3(-side, 0, 0), 0, .66).intersectObject(westRestroom.group, true);
      assert(hits.some(hit => hit.object.userData.architecturalGlass?.kind === 'window') && !hits.some(hit => !hit.object.material.transparent),
        '二楼女卫生间墙砖仍遮挡西侧原窗：' + [z, y, side]);
      result.westRestroomWindowRays++;
    }
  }
  return result;
}

export async function checkSeatedToilets(h) {
  const T = await import('/node_modules/three/build/three.module.js');
  const { inPolygon } = await import('/scripts/checks/shared/scene-geometry.mjs');
  const { checkPrivateRestrooms } = await import('/scripts/checks/spaces/sanitary/check_private_restrooms.mjs');
  const layouts = (await import('/src/spaces/restrooms/private-layouts.json')).default;
  const assert = (ok, text) => { if (!ok) throw Error(text); };
  const result = { seated: 0, rails: 0, bowls: 0, byFloor: [], private: checkPrivateRestrooms(h, T, layouts, inPolygon) };
  for (const world of h.built) {
    const fixtures = [], rails = [];
    world.group.updateMatrixWorld(true);
    world.group.traverse(o => {
      const d = o.userData;
      if (d.wardBathroom?.role === '坐便器' || d.privateRestroom?.kind === 'seated'
        || d.dsaSupport?.role === 'toilet' || ['accessible', 'seated'].includes(d.restroomFixture?.kind)) fixtures.push(o);
      if (d.toiletGrabRails) rails.push(o);
    });
    for (const item of fixtures) {
      const d = item.userData, pool = item.getObjectByName('便池内水面');
      assert(d.seatedToilet && pool?.isMesh && !d.toiletGrabRails, '坐便器未使用独立共享模型：' + item.name);
      const from = item.localToWorld(new T.Vector3(0, .70, .025));
      const hits = new T.Raycaster(from, new T.Vector3(0, -1, 0), 0, .60).intersectObject(item, true);
      assert(hits[0]?.object === pool && hits[0].point.y - world.floor.y < .30 && hits.some(hit => hit.distance > .48),
        '便池没有从座圈深入到真实凹腔及排水口：' + item.name);
      result.bowls++;
      const mount = rails.find(rail => rail.parent === item.parent && rail.position.distanceTo(item.position) < .001);
      assert(Boolean(mount) === Boolean(d.wardBathroom || d.restroomFixture?.kind === 'accessible'),
        '坐便器扶手不符合房间用途：' + item.name);
      if (d.restroomFixture?.kind === 'accessible') assert(mount.userData.restroomRails?.id === d.restroomFixture.id,
        '无障碍扶手与卫生间编号不对应：' + item.name);
      if (mount) result.rails++;
      result.seated++;
    }
    result.byFloor.push(fixtures.length);
    assert(rails.length === fixtures.filter(o => o.userData.wardBathroom || o.userData.restroomFixture?.kind === 'accessible').length,
      '有未对应的坐便器扶手：' + world.floor.id);
  }
  assert(JSON.stringify(result.byFloor) === '[1,2,23]' && result.rails === 20 && result.private.seated === 4,
    '楼层坐便器及独立扶手清单不全：' + JSON.stringify(result));
  return result;
}

export async function checkWardBalconies(h) {
  const T = await import('/node_modules/three/build/three.module.js');
  const { inPolygon, span } = await import('/scripts/checks/shared/scene-geometry.mjs');
  const assert = (ok, text) => { if (!ok) throw Error(text); };
  const world = h.built[2], result = { panes: 0, rays: 0, entries: 0 };
  const balconies = world.floor.windows.filter(w => w.evidence?.includes('MLC1 阳台门联固定玻璃'));
  assert(balconies.length === 2, '南北阳台应各有一块门联固定玻璃');
  world.group.updateMatrixWorld(true);
  for (const window of balconies) {
    const edge = span(window.a, window.b), index = world.floor.windows.indexOf(window);
    const room = world.floor.districts.find(r => r.ward === (edge.z < 17 ? '310' : '311'));
    assert(room && inPolygon(room.poly, edge.x, edge.z - .30), '阳台玻璃装入错误病房');
    for (const y of [.30, .68, 1.55, 2.04]) {
      const ray = new T.Raycaster(new T.Vector3(edge.x - .31, world.floor.y + y, edge.z - .25),
        new T.Vector3(0, 0, 1), 0, .34);
      const hit = ray.intersectObject(world.group, true)[0];
      assert(hit?.object.userData.architecturalGlass?.index === index, '门联玻璃被墙体或高窗台遮挡：' + room.name);
      result.rays++;
    }
    assert(!world.collision.clear(edge.x, edge.z, .10, false), '固定玻璃不应穿行：' + room.name);
    const source = world.floor.doors.find(d => d.evidence?.[1] === 'MLC1' && Math.hypot(d.b[0] - window.a[0], d.b[1] - edge.z) < .008);
    const at = source && span(source.a, source.b);
    const door = at && world.doors.find(d => Math.hypot(d.x - at.x, d.z - at.z) < .001);
    assert(door && source.glazed && !world.collision.clear(at.x, at.z, .235), '原玻璃门扇未正确封闭：' + room.name);
    try {
      door.activate(); door.update(1, null, 'manual');
      for (let dz = -.34; dz <= .341; dz += .02)
        assert(world.collision.clear(at.x, at.z + dz, .235), '阳台原入口打开后不可达：' + room.name);
    } finally { door.hold = 0; door.update(10, null, 'manual'); }
    result.panes++; result.entries++;
  }
  return result;
}

export async function checkWardSupportSigns(h) {
  const T = await import('/node_modules/three/build/three.module.js');
  const assert = (ok, text) => { if (!ok) throw Error(text); };
  const world = h.built[2], plates = [];
  world.group.updateMatrixWorld(true);
  world.group.traverse(o => { if (o.userData.wardSupportSign) plates.push(o); });
  const expected = [
    ['器械室', 37.194, 5.7, 0, 1], ['配餐间', 39.6035, 5.7, 0, 1],
    ['配餐间', 38.398, 2.7285, -1, 0], ['器械室', 38.398, 2.7285, 1, 0],
  ];
  assert(plates.length === expected.length, '病区配套间应有两块走廊门牌和两块连通门牌');
  let sightlines = 0, walkingSamples = 0;
  for (const [title, x, z, nx, nz] of expected) {
    const plate = plates.find(o => {
      const [px, pz] = o.userData.wardSupportSign.at;
      return o.userData.sign.title === title && Math.hypot(px - x, pz - z) < .002;
    });
    assert(plate, '缺少配套间门牌：' + title);
    const face = new T.Vector3(0, 0, 1).transformDirection(plate.matrixWorld);
    const center = plate.getWorldPosition(new T.Vector3());
    assert(face.x * nx + face.z * nz > .999 && (center.x - x) * nx + (center.z - z) * nz > .075,
      '门牌未朝向进入对应房间的一侧：' + title);
    const eye = new T.Vector3(x + nx * 1.10, world.floor.y + 1.62, z + nz * 1.10);
    for (const fraction of [-.32, 0, .32]) {
      const target = plate.localToWorld(new T.Vector3(plate.userData.sign.width * fraction, 0,
        plate.userData.roomWallPlaque ? .0218 : .021));
      const offset = target.clone().sub(eye);
      const ray = new T.Raycaster(eye, offset.clone().normalize(), 0, offset.length() + .01);
      // Static meshes are batched; check the hit against the printed face.
      const hit = ray.intersectObject(world.group, true)[0];
      assert(hit && hit.point.distanceTo(target) < .001, '配套间门牌视线被遮挡：' + title);
      sightlines++;
    }
  }
  const shared = world.doors.find(d => Math.hypot(d.x - 38.398, d.z - 2.7285) < .002);
  assert(shared, '器械室和配餐间之间缺少连通门');
  for (const mode of ['manual', 'auto']) {
    try {
      if (mode === 'manual') { shared.activate(); shared.update(1, null, mode); }
      else shared.update(1, { x: shared.x - .7, z: shared.z }, mode);
      assert(shared.open > .99, '配套间连通门无法开启：' + mode);
      for (let i = -14; i <= 14; i++) {
        assert(world.collision.clear(shared.x + i * .05, shared.z, .235), '配套间连通门洞不可通行');
        walkingSamples++;
      }
    } finally { shared.hold = 0; shared.update(10, null, 'manual'); }
  }
  return { plates: plates.length, sightlines, walkingSamples };
}

export async function checkGlazedDoorAudit(h) {
  const T = await import('/node_modules/three/build/three.module.js');
  const { span } = await import('/scripts/checks/shared/scene-geometry.mjs');
  const assert = (ok, text) => { if (!ok) throw Error(text); };
  const result = [];
  h.scene.updateMatrixWorld(true);
  for (const world of h.built) {
    const transoms = [];
    world.group.traverse(o => { if (o.userData.doorGlass === 'transom') transoms.push(o); });
    let doors = 0, sideGlazingDoors = 0;
    const panes = world.floor.windows.filter(w => w.type === 'glass' && !w.outside);
    for (const source of world.floor.doors) {
      const e = span(source.a, source.b);
      const alongsideGlass = panes.some(w => [source.a, source.b].some(p => [w.a, w.b].some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < .006)));
      assert(!alongsideGlass || source.glazed, '固定玻璃隔断中的门仍遗漏玻璃属性：' + world.floor.id + '/' + e.x + ',' + e.z);
      if (alongsideGlass) sideGlazingDoors++;
      if (!source.glazed) continue;
      const matching = transoms.filter(o => { const p = o.getWorldPosition(new T.Vector3()); return Math.hypot(p.x - e.x, p.z - e.z) < .02; });
      assert(matching.length === 1, '玻璃门缺少上方固定玻璃：' + world.floor.id + '/' + e.x + ',' + e.z);
      doors++;
    }
    result.push({ floor: world.floor.id, glazedDoors: doors, sideGlazingDoors });
  }
  return result;
}

export async function checkWardAnteGlazing(h) {
  const T = await import('/node_modules/three/build/three.module.js');
  const { span } = await import('/scripts/checks/shared/scene-geometry.mjs');
  const assert = (ok, text) => { if (!ok) throw Error(text); };
  const world = h.built[2];
  const result = { panes: 0, sightlines: 0, collisions: 0, glazedDoors: 0, doorSightlines: 0, doorModes: 0, walkingSamples: 0 };
  const panels = world.floor.windows.filter(w => w.wardAnteGlazing);
  assert(panels.length === 24, '12处前区入口应各有两片固定玻璃');
  const signs = []; world.group.traverse(o => { if (o.userData.sign?.kind === 'room') signs.push(o); });
  world.group.updateMatrixWorld(true);
  for (const panel of panels) {
    const edge = span(panel.a, panel.b), index = world.floor.windows.indexOf(panel);
    const samples = edge.length > 1.38 ? [-.33, -.17, .17, .33] : [-.28, 0, .28];
    for (const side of [-1, 1]) for (const t of samples) for (const y of [.4, 1.5, 2.3]) {
      const x = edge.x + edge.dx * edge.length * t, z = edge.z + edge.dz * edge.length * t;
      // A source column sits 139 mm behind one narrow north pane. Check
      // across the frame itself; that separate original column stays solid.
      const ray = new T.Raycaster(new T.Vector3(x - edge.dz * .10 * side, world.floor.y + y, z + edge.dx * .10 * side),
        new T.Vector3(edge.dz * side, 0, -edge.dx * side), 0, .20);
      const hits = ray.intersectObject(world.group, true);
      assert(hits[0]?.object.userData.architecturalGlass?.index === index && !hits.some(hit => !hit.object.material.transparent),
        '前区门侧玻璃仍被实墙、墙砖或窗框遮挡：' + panel.wardAnteGlazing.room + '/' + panel.wardAnteGlazing.side);
      result.sightlines++;
    }
    assert(!world.collision.clear(edge.x, edge.z, .02, false), '固定玻璃应保留阻挡：' + panel.wardAnteGlazing.room);
    result.collisions++; result.panes++;
  }
  const entries = panels.filter(w => w.wardAnteGlazing.side === 0);
  for (const panel of entries) {
    const { room, door: [x, z] } = panel.wardAnteGlazing;
    const source = world.floor.doors.find(d => {
      const e = span(d.a, d.b); return Math.hypot(e.x - x, e.z - z) < .002;
    });
    const door = world.doors.find(d => Math.hypot(d.x - x, d.z - z) < .002);
    assert(source && door, '玻璃前区原入口丢失：' + room);
    const edge = span(source.a, source.b);
    {
      assert(source.wardAntePartition === room && door.label === '打开玻璃门', '前区门未使用玻璃隔断做法：' + room);
      assert(!signs.some(o => Math.hypot(o.position.x - x, o.position.z - z) < .39), '前区玻璃门上不应挂牌：' + room);
      door.hold = 0; door.update(10, null, 'manual');
      assert(!world.collision.clear(x, z, .235), '关闭的前区玻璃门应阻挡通行：' + room);
      world.group.updateMatrixWorld(true);
      for (const face of [-1, 1]) for (const t of [-.32, 0, .32]) for (const [y, kind] of [[1.55, 'leaf'], [2.58, 'transom']]) {
        const a = edge.x + edge.dx * edge.length * t, b = edge.z + edge.dz * edge.length * t;
        const ray = new T.Raycaster(new T.Vector3(a - edge.dz * .10 * face, world.floor.y + y, b + edge.dx * .10 * face),
          new T.Vector3(edge.dz * face, 0, -edge.dx * face), 0, .20);
        const hits = ray.intersectObject(world.group, true);
        assert(hits[0]?.object.userData.doorGlass === kind && hits.every(hit => hit.object.material.transparent),
          '前区门扇或上亮未通透：' + room + '/' + kind);
        result.doorSightlines++;
      }
      result.glazedDoors++;
    }
    for (const mode of ['manual', 'auto']) {
      try {
        door.hold = 0; door.update(10, null, 'manual');
        if (mode === 'manual') { door.activate(); door.update(1, null, mode); }
        else door.update(1, { x, z: z < 6 ? z + .55 : z - .55 }, mode);
        assert(door.open > .99, '前区原门无法打开：' + room + '/' + mode);
        for (let i = 0; i <= 20; i++) {
          const distance = -.32 + i * .032, a = x - edge.dz * distance, b = z + edge.dx * distance;
          assert(world.collision.clear(a, b, .235), '玻璃或家具封住前区原门洞：' + room);
          result.walkingSamples++;
        }
        result.doorModes++;
      } finally { door.hold = 0; door.update(10, null, 'manual'); }
    }
  }
  assert(result.glazedDoors === 12, '11处盥洗前区及318储物区都应有玻璃门和上亮');
  assert(!signs.some(o => o.userData.sign.title.includes('卫生间 · 盥洗前区')), '病房前区不应挂详细卫生间名称');
  const { doorRoom } = await import('/src/building/openings/door-specs.js');
  let bathroomSigns = 0;
  for (const source of world.floor.doors) {
    const edge = span(source.a, source.b), { room } = doorRoom(world.floor, source, edge);
    if (!room?.wardBathroom) continue;
    const door = world.doors.find(d => Math.hypot(d.x - edge.x, d.z - edge.z) < .002);
    assert(door?.label === '卫生间 · 开门', '病房卫生间开门提示过度命名');
    assert(signs.some(o => o.userData.sign.title === '卫生间' && Math.hypot(o.position.x - edge.x, o.position.z - edge.z) < .4),
      '病房卫生间缺少简洁门牌');
    bathroomSigns++;
  }
  assert(bathroomSigns === 17, '17处普通病房卫生间门牌未全覆盖');
  return { ...result, bathroomSigns };
}

export async function checkWardRoomStreaming(h) {
  const { WARD_ROOMS } = await import('/src/spaces/ward/layout.js');
  const { inPolygon, span } = await import('/scripts/checks/shared/scene-geometry.mjs');
  const storage = (await import('/src/spaces/ward/storage/layouts.json')).default;
  const assert = (ok, text) => { if (!ok) throw Error(text); };
  const world = h.built[2], result = [];
  for (const room of WARD_ROOMS) {
    const bed = room.beds[0], poly = world.floor.rooms.find(p => inPolygon(p, bed.x, bed.z));
    const entry = world.floor.doors.map(d => span(d.a, d.b)).find(e => Math.hypot(e.x - room.door[0], e.z - room.door[1]) < .025);
    const inside = entry && [-1, 1].map(side => [entry.x - entry.dz * .60 * side, entry.z + entry.dx * .60 * side])
      .find(p => inPolygon(poly, ...p));
    assert(inside && await h.go(3, ...inside, bed.x, bed.z), '病房正常入口加载失败：' + room.code);
    assert(inPolygon(poly, h.player.position.x, h.player.position.z), '查看点落到病房外：' + room.code);
    const data = { room: room.code, beds: 0, bedside: 0, banks: 0, bays: 0, terminals: 0, entrance: 0 };
    world.group.traverseVisible(o => {
      const d = o.userData;
      if (d.patientBed?.room === room.code) data.beds++;
      if (d.bedsideCabinet?.room === room.code) data.bedside++;
      if (d.wardStorage?.room === room.code) { data.banks++; data.bays += d.wardStorage.bays; }
      if (d.bedsideTerminal?.room === room.code) data.terminals++;
      if (d.wardEntranceDisplay?.room === room.code) data.entrance++;
    });
    const banks = storage.filter(s => s.room === room.code);
    assert(data.beds === room.beds.length && data.bedside === data.beds && data.terminals === data.beds
      && data.banks === banks.length && data.bays === banks.reduce((sum, b) => sum + b.bays, 0) && data.entrance === 1,
    '实际漫游病房设备或柜子不完整：' + JSON.stringify(data));
    const bins = world.group.getObjectByName(`分类脚踏垃圾桶组 · ${room.title}`);
    assert(bins && inPolygon(poly, bins.position.x, bins.position.z) && bins.children.length === 2
      && bins.getObjectByName('黄色医疗废物桶') && bins.getObjectByName('灰色生活垃圾桶'),
    '病房内缺少黄／黑分类桶：' + room.code);
    result.push(data);
  }
  assert(!h.stream.failures.size, '逐房访问发现流式加载错误');
  return result;
}

export async function checkWardBathroomTravel(h) {
  const { inPolygon, span } = await import('/scripts/checks/shared/scene-geometry.mjs');
  const layouts = (await import('/src/spaces/ward/patient-bathroom/layout.json')).default;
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

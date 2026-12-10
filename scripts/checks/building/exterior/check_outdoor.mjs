// Checks the installed model and the real Player, including the step down to
// the exterior landing. A 2D doorway-only check cannot catch missing support.
export async function checkEmergencyEntrance(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const { currentRoom } = await import('/src/interaction/navigation/room-location.js');
  const result = { modes: 0, walkingSamples: 0, supports: 0, edges: 0 };
  try {
    for (const x of [16.55, 17.157, 17.75]) for (const mode of ['manual', 'auto']) {
      await h.go(1, x, 42.7, x, 46);
      const world = h.built[0], p = h.player.position;
      const door = world.doors.find(d => Math.hypot(d.x - 17.157, d.z - 43.799) < .005);
      assert(door, '缺少建筑14 M2421急诊大门');
      door.hold = 0; door.update(1, null, 'manual');
      assert(!world.collision.clear(door.x, door.z), '急诊大门关闭时须保留碰撞');
      if (mode === 'manual') door.activate();
      door.update(.5, p, mode);
      assert(door.open === 1, `急诊大门不能开启：${mode}`);
      for (const z of [45.9, 42.7]) {
        const distance = Math.abs(z - p.z), count = Math.ceil(distance / .025);
        h.player.yaw = Math.atan2(0, p.z - z);
        h.player.keys.add('KeyW'); h.player.keyDeadline = Infinity;
        for (let i = 0; i < count; i++) {
          const dt = distance / count / 1.72, y = p.y;
          if (mode === 'manual' && Math.hypot(p.x - door.x, p.z - door.z) < door.range) door.activate();
          door.update(dt, p, mode); h.player.speed = 1.72;
          h.player.update(dt, h.staircases.navigation(world, p), false);
          assert(Math.abs(p.y - y) < .022, '急诊门槛标高不连续'); result.walkingSamples++;
        }
        assert(Math.hypot(p.x - x, p.z - z) < .001,
          `急诊大门实际往返被挡：${mode} / ${x}→${z} / ${p.x},${p.z}`);
        assert(Math.abs(p.y - (z > 44 ? -.021 : 0)) < .001, '室外铺地与室内楼板标高错误');
      }
      h.player.resetInput(); result.modes++;
    }
    const world = h.built[0]; h.scene.updateMatrixWorld(true);
    assert(currentRoom(world.floor, 17.157, 45).name === '急诊大门外平台', '室外位置名称错误');
    for (const [x, z] of [[17.157, 43.45], [6.5, 39.35]])
      assert(!currentRoom(world.floor, x, z).name.includes('平台'), '室内位置误判为室外平台');
    for (const x of [16.55, 17.157, 17.75]) for (const z of [44, 44.5, 45, 45.9, 46.5]) {
      const hit = new THREE.Raycaster(new THREE.Vector3(x, .3, z), new THREE.Vector3(0, -1, 0), 0, .5)
        .intersectObject(h.scene, true).find(hit => !hit.object.material.transparent);
      assert(hit && Math.abs(hit.point.y + .021) < .001, `急诊门外平台缺实体承托：${x},${z}`);
      assert(world.collision.clear(x, z), `急诊平台未纳入行走范围：${x},${z}`); result.supports++;
    }
    const nav = h.staircases.navigation(world, { x: 17.157, z: 45, y: -.021 });
    for (const [x, z] of [[17.157, 46.8], [17.157, 47], [10.85, 45], [23.85, 45]]) {
      assert(!nav.clear(x, z), '急诊平台边缘不能悬空站立'); result.edges++;
    }
    for (const x of [15.955, 18.359]) assert(!world.collision.clear(x, 43.799), '急诊门框碰撞丢失');
    return result;
  } finally { h.player.resetInput(); }
}

export function checkPharmacyAccess(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const world = h.built[0], access = world.floor.exteriorAccess[0];
  const door = world.doors.find(d => Math.abs(d.x - 1.0855) < .01 && Math.abs(d.z - 3.302) < .01);
  const result = { modes: 0, walkingSamples: 0, supports: 0, edges: 0 };
  assert(access?.id === 'pharmacy-north' && access.steps.length === 4, '缺少原图药房平台与四级台阶');
  h.scene.updateMatrixWorld(true);
  for (const [x, z, y] of [[1.1, 2.5, .020], [5.4, .7, .020], [1.1, -.7, -.750],
    [1.1, .05, -.5575], [1.1, .4, -.365], [1.1, .75, -.1725], [1.1, 1.1, .020]]) {
    const hit = new THREE.Raycaster(new THREE.Vector3(x, 1, z), new THREE.Vector3(0, -1, 0), 0, 2)
      .intersectObject(h.scene, true).find(hit => !hit.object.material.transparent);
    assert(hit && Math.abs(hit.point.y - y) < .002, `台阶被地面覆盖或缺少实际承托：${x},${z},${y}`);
    result.supports++;
  }
  for (const mode of ['manual', 'auto']) {
    h.go(1, 1.1, 4.8, 1.1, -1);
    door.hold = 0; door.update(1, null, 'manual');
    assert(!world.collision.clear(door.x, door.z), '关闭北门须保持碰撞');
    if (mode === 'manual') door.activate();
    door.update(.5, { x: 1.1, z: 4.1 }, mode);
    assert(door.open === 1, `北门不能开启：${mode}`);
    const route = [[1.1, 4.8], [1.1, 2.35], [2.5, 2.35], [2.5, -.9],
      [2.5, 2.35], [1.1, 2.35], [1.1, 4.8]];
    const p = h.player.position;
    for (const next of route.slice(1)) {
      const distance = Math.hypot(p.x - next[0], p.z - next[1]), count = Math.ceil(distance / .025);
      h.player.yaw = Math.atan2(p.x - next[0], p.z - next[1]);
      h.player.keys.add('KeyW'); h.player.keyDeadline = Infinity;
      for (let i = 0; i < count; i++) {
        const dt = distance / count / 1.72, previousY = p.y;
        if (mode === 'manual' && Math.hypot(p.x - door.x, p.z - door.z) < door.range) door.activate();
        door.update(dt, p, mode);
        h.player.speed = 1.72;
        h.player.update(dt, h.staircases.navigation(world, p), false);
        assert(Math.abs(p.y - previousY) < .245, '平台或台阶高程跳跃');
        result.walkingSamples++;
      }
      assert(Math.hypot(p.x - next[0], p.z - next[1]) < .001,
        `药房实际行走被挡：${mode} → ${next}，实际 ${p.x},${p.z}`);
      if (next[1] === -.9) assert(Math.abs(p.y + .75) < .001, '须实际下到室外-.750落地');
    }
    assert(Math.abs(p.y) < .001, '回到药房须恢复室内零标高');
    h.player.resetInput(); result.modes++;
  }
  for (const [x, z, y] of [[.05, 2.5, .02], [4.85, .4, -.365], [5.05, .4, .02], [2.5, -2.05, -.75]]) {
    const nav = h.staircases.navigation(world, { x, z, y });
    assert(!nav.clear(x, z), '平台、台阶或落地边缘不能悬空站立'); result.edges++;
  }
  assert(!world.floor.views.some(v => v.name === '药房北门平台'), '平台检查机位不得混入房间目录');
  h.go(1, 2.5, 2.35, 2.5, -.9, .02, -.38);
  assert(Math.abs(h.player.position.y - .02) < .001, '平台检查须使用真实标高');
  return result;
}

export function checkInpatientCanopy(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const world = h.built[0], canopy = world.floor.exteriorCanopies[0];
  const result = { ceilingSamples: 0, fasciaSamples: 0, columns: 0, modes: 0, walkingSamples: 0, atrium: true };
  assert(canopy?.columns.length === 2, '须使用原图两根门廊柱');
  h.scene.updateMatrixWorld(true);
  // From the changing-room side, the wall and both parts of the canopy
  // previously contributed a right-facing triangle on the plane x=48.98.
  for (const z of [29.73, 29.84, 29.97, 30.05, 30.072, 30.42, 35.42]) {
    for (const y of [(canopy.ceiling + canopy.underside) / 2, (canopy.underside + canopy.top) / 2]) {
      const hits = new THREE.Raycaster(new THREE.Vector3(49.06, y, z), new THREE.Vector3(-1, 0, 0), 0, .09)
        .intersectObject(h.scene, true);
      assert(hits.length === 1 && Math.abs(hits[0].point.x - 48.98) < .001, '住院雨棚右侧接头重叠或透缝：' + [y, z]);
      result.fasciaSamples++;
    }
  }
  for (const x of [35.7, 38.6, 42, 45.1, 47.5]) for (const z of [30.7, 31.4, 33.1, 34, 35, 35.8]) {
    const hit = new THREE.Raycaster(new THREE.Vector3(x, 2, z), new THREE.Vector3(0, 1, 0), 0, canopy.ceiling)
      .intersectObject(h.scene, true).find(hit => !hit.object.material.transparent);
    assert(hit && Math.abs(hit.point.y - canopy.ceiling) < .003, `门廊缺连续天花：${x},${z}`);
    result.ceilingSamples++;
  }
  for (const column of canopy.columns) {
    const ring = column[0], x = ring.reduce((v, p) => v + p[0], 0) / ring.length;
    const z = ring.reduce((v, p) => v + p[1], 0) / ring.length;
    const hit = new THREE.Raycaster(new THREE.Vector3(x, 1.5, z - 1), new THREE.Vector3(0, 0, 1), 0, 2)
      .intersectObject(h.scene, true).find(hit => !hit.object.material.transparent);
    assert(hit && Math.abs(hit.point.z - Math.min(...ring.map(p => p[1]))) < .002,
      '门廊柱实体位置须来自原图');
    assert(!world.collision.clear(x, z), '门廊柱须有实际碰撞'); result.columns++;
  }
  assert(world.collision.clear(36.18, 33.25) && world.collision.clear(48.15, 33.25), '须清除旧猜测柱位碰撞');
  const atrium = new THREE.Raycaster(new THREE.Vector3(42, 2, 25.5), new THREE.Vector3(0, 1, 0), 0, 7)
    .intersectObject(h.scene, true).find(hit => !hit.object.material.transparent);
  assert(atrium && Math.abs(atrium.point.y - 7.54) < .003, '门廊补顶不能填掉室内双层挑空');
  const door = world.doors.find(d => Math.abs(d.x - 42.001) < .02 && Math.abs(d.z - 29.936) < .02);
  assert(door, '须保留原中间玻璃入口');
  for (const mode of ['manual', 'auto']) {
    h.go(1, 42.001, 28.9, 42.001, 35.5);
    const p = h.player.position;
    door.hold = 0; door.update(1, null, 'manual');
    if (mode === 'manual') door.activate();
    door.update(.5, p, mode);
    for (const next of [[42.001, 35.5], [42.001, 28.9]]) {
      const distance = Math.hypot(p.x - next[0], p.z - next[1]), count = Math.ceil(distance / .025);
      h.player.yaw = Math.atan2(p.x - next[0], p.z - next[1]);
      h.player.keys.add('KeyW'); h.player.keyDeadline = Infinity;
      for (let i = 0; i < count; i++) {
        const dt = distance / count / 1.72;
        if (mode === 'manual' && Math.hypot(p.x - door.x, p.z - door.z) < door.range) door.activate();
        door.update(dt, p, mode); h.player.speed = 1.72;
        h.player.update(dt, h.staircases.navigation(world, p), false); result.walkingSamples++;
      }
      assert(Math.hypot(p.x - next[0], p.z - next[1]) < .001, `住院门廊无法实际往返：${mode}`);
    }
    h.player.resetInput(); result.modes++;
  }
  return result;
}

export function checkEntranceLink(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const world = h.built[0], canopy = world.floor.exteriorCanopies[0];
  const result = { doorPairs: 0, walkingSamples: 0, supportSamples: 0, columnSamples: 0 };
  assert(Math.abs(canopy.ceiling - 6.70) < .001, '住院门廊天花应在约1.5层高度');
  h.scene.updateMatrixWorld(true);
  for (const x of [28.1, 30, 32.5, 33, 33.8, 34.2, 38, 42, 47]) for (const z of [33.8, 34.4, 38.3]) {
    const expected = -.015 - (z - 29.936) * .035 / 11.920;
    const hit = new THREE.Raycaster(new THREE.Vector3(x, .3, z), new THREE.Vector3(0, -1, 0), 0, .5)
      .intersectObject(h.scene, true).find(hit => !hit.object.material.transparent);
    assert(hit && Math.abs(hit.point.y - expected) < .001, `急诊到住院平台缺承托或高程错误：${x},${z}`);
    result.supportSamples++;
  }
  for (const [ring] of canopy.columns) {
    const x = ring.reduce((sum, p) => sum + p[0], 0) / ring.length;
    const z = Math.min(...ring.map(p => p[1]));
    for (const y of [.2, 3.96, 4.5, 5.9, 6.68, 7.15]) {
      const hits = new THREE.Raycaster(new THREE.Vector3(x, y, z - .06), new THREE.Vector3(0, 0, 1), 0, .12)
        .intersectObject(h.scene, true).filter(hit => !hit.object.material.transparent);
      assert(y < 7 ? hits.length > 0 : !hits.length, '门廊柱须贯通至雨篷，雨篷上方不得残留分层柱段');
      result.columnSamples++;
    }
  }
  const exits = world.doors.filter(d => Math.abs(d.x - 27.599) < .005 && d.z > 33 && d.z < 39);
  const entries = world.doors.filter(d => Math.abs(d.z - 29.936) < .005 && d.x > 39 && d.x < 45);
  assert(exits.length === 2 && entries.length === 3, '须保留两处急诊东门与三处住院玻璃门');
  for (const exit of exits) for (const entry of entries) for (const mode of ['manual', 'auto']) {
    h.go(1, 26.7, exit.z, 30.4, exit.z);
    const p = h.player.position;
    for (const d of [...exits, ...entries]) { d.hold = 0; d.update(1, null, 'manual'); }
    const route = [[26.7, exit.z], [30.4, exit.z], [30.4, 33.8], [entry.x, 33.8], [entry.x, 28.9]];
    for (const next of [...route.slice(1), ...route.slice(0, -1).reverse()]) {
      const distance = Math.hypot(p.x - next[0], p.z - next[1]), count = Math.ceil(distance / .025);
      h.player.yaw = Math.atan2(p.x - next[0], p.z - next[1]);
      h.player.keys.add('KeyW'); h.player.keyDeadline = Infinity;
      for (let i = 0; i < count; i++) {
        const dt = distance / count / 1.72, y = p.y;
        for (const d of [exit, entry]) {
          if (mode === 'manual' && Math.hypot(p.x - d.x, p.z - d.z) < d.range) d.activate();
          d.update(dt, p, mode);
        }
        h.player.speed = 1.72;
        h.player.update(dt, h.staircases.navigation(world, p), false);
        assert(Math.abs(p.y - y) < .04, '无障碍入口不应出现台阶或标高跳跃');
        result.walkingSamples++;
      }
      assert(Math.hypot(p.x - next[0], p.z - next[1]) < .001,
        `急诊东门与住院入口实际往返被阻挡：${mode} / ${exit.z}→${entry.x} / ${next} / ${p.x},${p.z}`);
    }
    h.player.resetInput(); result.doorPairs++;
  }
  return result;
}

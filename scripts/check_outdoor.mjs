// Checks the installed model and the real Player, including the step down to
// the exterior landing. A 2D doorway-only check cannot catch missing support.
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
  const index = world.floor.views.findIndex(v => v.name === '药房北门平台');
  assert(index >= 0, '缺少地图平台观察点');
  h.ui.guide(1); document.querySelectorAll('#viewList button')[index].click();
  assert(!document.getElementById('guide').open && Math.abs(h.player.position.y - .02) < .001,
    '地图跳转须使用平台真实标高');
  return result;
}

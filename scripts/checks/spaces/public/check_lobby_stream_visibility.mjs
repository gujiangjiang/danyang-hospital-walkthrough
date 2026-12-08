// Inspect the installed scene from above the void, where a first-floor-only
// visibility rule used to discard the ceiling, chandelier and furnishings.
export async function checkLobbyStreamVisibility(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const compareCompleteFloor = world => {
    const target = new THREE.WebGLRenderTarget(256, 192), previous = h.renderer.getRenderTarget();
    const pixels = [new Uint8Array(256 * 192 * 4), new Uint8Array(256 * 192 * 4)];
    const extra = world.tasks.filter(task => !task.group);
    const render = index => {
      h.renderer.setRenderTarget(target); h.renderer.render(h.scene, h.camera);
      h.renderer.readRenderTargetPixels(target, 0, 0, 256, 192, pixels[index]);
    };
    try {
      render(0);
      // Use the same installed shell, camera and animation instant, but build
      // every room on the viewed floor as an independent visibility reference.
      for (const task of extra) h.stream.load(task);
      render(1);
      let changedPixels = 0;
      for (let i = 0; i < pixels[0].length; i += 4)
        if ([0, 1, 2].some(c => Math.abs(pixels[0][i + c] - pixels[1][i + c]) > 3)) changedPixels++;
      assert(changedPixels <= 24, '透窗画面与完整陈设存在缺失：' + changedPixels + ' pixels');
      return { changedPixels, referenceTasks: world.tasks.length };
    } finally {
      for (const task of extra) h.stream.unload(task);
      h.renderer.setRenderTarget(previous); target.dispose();
    }
  };
  const results = [];
  for (const [name, pose] of [
    ['meeting', [2, 39.5, 22.1, 42, 28, 4.5, .05]],
    ['duty', [2, 46.75, 22.05, 42, 27.5, 4.5, -.20]],
    ['changing', [2, 48.18, 22.05, 42, 27, 4.5, .05]],
  ]) {
    await h.go(3, 28.15, 18, 29.1, 21);
    assert(!h.built[0].detailRoot && !h.built[1].detailRoot, '离开门厅后跨层资源未释放');
    assert(await h.go(...pose), name + ' 视角加载失败');
    const lower = h.built[0], visible = [], grilles = [], chandeliers = [];
    h.scene.updateMatrixWorld(true);
    h.scene.traverseVisible(object => {
      if (object.isMesh) visible.push(object);
      if (object.userData.lobbySupplyGrille) grilles.push(object);
      if (object.name === '住院部门厅 · 水晶吊灯') chandeliers.push(object);
    });
    let ceilingRays = 0;
    for (const x of [36.1, 39.2, 44.3, 47]) for (const z of [24, 26, 28.5]) {
      const hits = new THREE.Raycaster(new THREE.Vector3(x, 6.3, z), new THREE.Vector3(0, 1, 0), 0, 2)
        .intersectObjects(visible, false).filter(hit => !hit.object.material.transparent);
      assert(hits.some(hit => Math.abs(hit.point.y - 7.54) < .002), name + ' 透窗缺少7.54米挑空吊顶：' + [x, z]);
      ceilingRays++;
    }
    assert(lower.detailRoot, name + ' 透窗未保留一层完整建筑');
    assert(chandeliers.length === 1, name + ' 透窗水晶吊灯缺失或重复');
    assert(grilles.length === 3, name + ' 透窗三跨侧送风口缺失');
    assert(lower.tasks.some(task => task.group && task.name === '原图工作台'), name + ' 导医台未加载');
    assert(lower.tasks.filter(task => task.group && task.name === '室内陈设').length >= 6, name + ' 门厅家具未完整加载');
    const pitches = [];
    for (const pitch of [.16, -.55, -1.02]) {
      h.player.pitch = pitch; h.player.syncCamera();
      pitches.push({ pitch, ...compareCompleteFloor(lower) });
    }
    results.push({ name, ceilingRays, chandeliers: chandeliers.length, grilles: grilles.length,
      tasks: lower.tasks.filter(task => task.group).length, position: { x: h.player.position.x, z: h.player.position.z }, gpu: pitches });
  }

  const lower = h.built[0], task = lower.tasks.find(task => task.name === '原图工作台');
  lower.envelope.add(task.group);
  assert(!h.stream.nearReady(2, h.player.position), '隐藏的一层陈设被误判为二层视角已就绪');
  await h.stream.prepare(2, h.player.position);
  assert(h.stream.taskReady(task) && h.stream.nearReady(2, h.player.position), '跨层隐藏陈设未重建');
  h.stream.releaseShell(lower);
  assert(!h.stream.nearReady(2, h.player.position), '缺少一层建筑被误判为二层视角已就绪');
  await h.stream.prepare(2, h.player.position);
  assert(h.stream.nearReady(2, h.player.position), '跨层建筑未重建');

  // Enter at the corridor end of each room, before approaching or turning
  // toward a window. The whole visible lobby must already be resident.
  const entrances = [];
  for (const [name, x, z] of [['meeting', 35.94, 21.77], ['duty', 45.85, 17.50], ['changing', 49.2, 17.5]]) {
    await h.go(2, x, z, x, z - 2);
    assert(lower.detailRoot && lower.tasks.some(task => task.group && task.name === '原图工作台'), name + ' 入口未提前加载');
    entrances.push(name);
  }
  await h.go(1, 42, 20.5, 42, 26);
  assert(h.built[1].tasks.some(task => task.group && task.name === '示教会议室'), '大厅开放接待区未加载内窗后房间');
  await h.go(1, 42, 27, 42, 23, 0, .6);
  const upward = compareCompleteFloor(h.built[1]);

  await h.go(3, 28.15, 18, 29.1, 21);
  const load = h.stream.load;
  let attempts = 0;
  h.stream.load = function (task) {
    if (task.world.floor.id === 1 && task.name === '原图工作台') { attempts++; throw new Error('Injected remote lobby failure'); }
    return load.call(this, task);
  };
  try {
    assert(await h.go(2, 39.5, 22.1, 42, 28) === false, '跨层失败被误判为场景完整');
    assert(attempts === 2 && h.player.canMove() && h.player.position.y === 4.5,
      '跨层背景失败未重试或打断了当前楼层漫游');
    assert(h.stream.queue.some(task => task.world.floor.id === 1 && task.name === '原图工作台'), '失败的跨层任务被丢弃');
  } finally { h.stream.load = load; }
  await new Promise(requestAnimationFrame);
  assert(document.getElementById('streamStatus').dataset.state === 'failed', '缺少跨层失败提示');
  document.getElementById('retryLoad').click();
  await new Promise((resolve, reject) => {
    const end = performance.now() + 30000;
    function check() {
      if (h.stream.nearReady(2, h.player.position)) return resolve();
      if (performance.now() > end) return reject(new Error('跨层重试超时'));
      requestAnimationFrame(check);
    } check();
  });
  assert(h.stream.nearReady(2, h.player.position), '跨层失败后手动重试未恢复');
  await h.go(3, 28.15, 18, 29.1, 21);
  assert(!lower.detailRoot && lower.detailGroups.size === 0 && !h.built[1].detailRoot, '离开可见区域后未释放资源');
  return { views: results, entrances, upward, hiddenRemoteDetected: true, remoteShellDetected: true,
    remoteFailureAttempts: attempts, manualRetryRecovered: true, resourcesReleased: true };
}

// Exercise the real map/loading UI and GPU output, including failed work.
export async function checkStreamVisibility(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
  const wait = async condition => {
    const end = performance.now() + 30000;
    while (!condition()) {
      if (performance.now() > end) throw new Error('Loading state did not settle');
      await frame();
    }
  };
  const overlay = document.getElementById('entryFade');
  const ready = () => !overlay.classList.contains('loading');
  const first = h.built[0].floor.views[0];
  const lab = h.built[1].floor.views.find(view => view.name === '急诊检验');
  const go = (floor, view) => h.go(floor, view.x, view.z, view.lookX, view.lookZ);
  const mapJump = () => {
    h.ui.guide(2);
    const button = [...document.querySelectorAll('#viewList button')]
      .find(button => button.querySelector('strong')?.textContent === lab.name);
    assert(button, 'Missing lab map destination');
    button.click();
    assert(!document.getElementById('guide').open, 'Map hides the destination loading screen');
    assert(overlay.classList.contains('loading') && overlay.getAttribute('aria-hidden') === 'false',
      'Map jump must show loading before preparing the destination');
    assert(document.getElementById('scene').getAttribute('aria-busy') === 'true', 'Missing busy state');
    assert(getComputedStyle(document.querySelector('.loadingSpinner')).animationName !== 'none', 'Missing loading animation');
  };
  const checkVisible = () => {
    const world = h.built[1], visible = new Set();
    h.scene.updateMatrixWorld(true);
    h.scene.traverseVisible(object => visible.add(object));
    assert(world.detailGroups.size > 0, 'Lab has no furnishings');
    for (const group of world.detailGroups) {
      assert(visible.has(group), 'Loaded furniture is invisible: ' + group.name);
      assert(Math.abs(group.getWorldPosition(new THREE.Vector3()).y - 4.5) < .0001, 'Incorrect furniture floor height');
    }
    assert(world.envelope.children.every(child => !world.detailGroups.has(child)), 'Distant envelope owns active furnishings');
    return world.detailGroups.size;
  };

  // The first destination is cold: 2F has not been built on this visit.
  mapJump();
  await wait(ready);
  const visibleGroups = checkVisible();
  const world = h.built[1], target = new THREE.WebGLRenderTarget(192, 192);
  const previous = h.renderer.getRenderTarget();
  const pixels = [new Uint8Array(192 * 192 * 4), new Uint8Array(192 * 192 * 4)];
  try {
    h.renderer.setRenderTarget(target);
    h.renderer.render(h.scene, h.camera);
    h.renderer.readRenderTargetPixels(target, 0, 0, 192, 192, pixels[0]);
    for (const group of world.detailGroups) group.visible = false;
    h.renderer.render(h.scene, h.camera);
    h.renderer.readRenderTargetPixels(target, 0, 0, 192, 192, pixels[1]);
  } finally {
    for (const group of world.detailGroups) group.visible = true;
    h.renderer.setRenderTarget(previous); target.dispose();
  }
  let furnishingPixels = 0;
  for (let i = 0; i < pixels[0].length; i += 4) {
    if ([0, 1, 2].some(c => Math.abs(pixels[0][i + c] - pixels[1][i + c]) > 8)) furnishingPixels++;
  }
  assert(furnishingPixels > 1000, 'Loaded lab furniture does not contribute to GPU output');

  const task = world.tasks.find(task => task.name === '检验大厅');
  world.envelope.add(task.group);
  assert(!h.stream.nearReady(2, h.player.position), 'Hidden furniture was reported ready');
  await h.stream.prepare(2, h.player.position);
  checkVisible();

  await go(1, first);
  assert(world.detailGroups.size === 0 && !world.detailRoot, 'Leaving floor retained its furnishings');
  const advance = h.stream.advanceShell;
  let shellFailures = 0;
  h.stream.advanceShell = function (world) {
    if (world.floor.id === 2 && world.shellBuild.root && shellFailures++ === 0) throw new Error('Injected shell failure');
    return advance.call(this, world);
  };
  try { assert(await go(2, lab), 'Partial shell did not recover automatically'); }
  finally { h.stream.advanceShell = advance; }
  checkVisible();

  await go(1, first);
  const load = h.stream.load;
  let failures = 0;
  h.stream.load = function (task) {
    if (task.name === '检验大厅' && failures++ === 0) throw new Error('Injected transient furnishing failure');
    return load.call(this, task);
  };
  try { assert(await go(2, lab), 'Transient furnishing failure did not recover automatically'); }
  finally { h.stream.load = load; }
  checkVisible();

  await go(1, first);
  let attempts = 0;
  h.stream.load = function (task) {
    if (task.name === '检验大厅') { attempts++; throw new Error('Injected persistent furnishing failure'); }
    return load.call(this, task);
  };
  try {
    mapJump();
    await wait(() => overlay.classList.contains('failed'));
    assert(attempts === 2, 'Expected one automatic retry');
    assert(h.stream.queue.some(task => task.name === '检验大厅'), 'Failed work was discarded');
    assert(!document.getElementById('retryLoad').hidden, 'Missing manual retry');
    assert(overlay.getAttribute('aria-hidden') === 'false' && getComputedStyle(overlay).opacity === '1',
      'Failed load exposed the incomplete scene');
  } finally { h.stream.load = load; }
  document.getElementById('retryLoad').click();
  await wait(ready);
  checkVisible();
  assert(!document.getElementById('scene').hasAttribute('aria-busy'), 'Successful retry left the scene busy');
  await go(1, first);
  return { visibleGroups, furnishingPixels, hiddenParentDetected: true, partialShellRecovered: true,
    transientFailureRecovered: true, persistentFailureAttempts: attempts, manualRetryRecovered: true };
}

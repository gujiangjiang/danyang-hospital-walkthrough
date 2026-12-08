import assert from 'node:assert/strict';
import { browserSession } from '../shared/browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  const wait = condition => browser.evaluate(`new Promise((resolve, reject) => {
    const deadline = performance.now() + 15000;
    function check() {
      if (${condition}) return resolve();
      if (performance.now() > deadline) return reject(new Error(${JSON.stringify(condition)}));
      requestAnimationFrame(check);
    }
    check();
  })`);
  try {
    await browser.command('Emulation.setFocusEmulationEnabled', { enabled: true });
    await browser.navigate(origin);
    assert(await browser.evaluate('window.__hospital.go(1,42,32.8,42,35,0,0)'));
    await wait('window.__hospital.built[1].detailRoot && !window.__hospital.built[1].detailRoot.visible && document.getElementById("streamStatus").hidden');

    for (const [label, pose, code] of [
      ['天井玻璃', [3, 25.8, 30.5, 35, 26, 9, -.3], 'KeyD'],
      ['住院大厅入口', [1, 42, 29.2, 42, 25, 0, .12], 'KeyW'],
    ]) {
      const courtyard = pose[0] === 3;
      const points = await browser.evaluate(`(async () => {
        const h = window.__hospital, s = h.stream, p = h.player.position;
        if (!await h.go(...${JSON.stringify(pose)})) throw new Error('Invalid test viewpoint');
        const building = ${courtyard} ? h.built[2] : h.built[1];
        const view = s.view.get(building.floor.id);
        const tasks = ${courtyard} ? building.tasks.filter(t => s.taskReady(t) && s.visibility.taskVisible(t, view)
          && Math.hypot(Math.max(t.bounds[0] - p.x, 0, p.x - t.bounds[2]), Math.max(t.bounds[1] - p.z, 0, p.z - t.bounds[3])) > s.radius)
          : [];
        if (${courtyard} && !tasks.length) throw new Error('No distant room to stream through the glass');
        const step = s.step, draw = h.lightingRenderer.draw;
        const audit = window.__roaming = { x: p.x, z: p.z, draws: 0, tasks, building };
        s.step = () => {}; // Hold the asset queue while real input and rendering continue.
        h.lightingRenderer.draw = () => { audit.draws++; draw(); };
        audit.resume = () => { s.step = step; h.lightingRenderer.draw = draw; };
        if (${courtyard}) tasks.forEach(t => s.unload(t));
        else s.releaseShell(building);
        h.player.yaw += .5; h.player.syncCamera();
        const move = document.querySelector('[data-move="${code}"]').getBoundingClientRect();
        return { look: { x: innerWidth * .25, y: innerHeight * .5, id: 1 },
          move: { x: move.x + move.width / 2, y: move.y + move.height / 2, id: 2 } };
      })()`);

      const delta = .5 / (.00217 * (mobile ? 1.72 : 1.32));
      const moveLook = x => mobile
        ? browser.command('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...points.look, x }, points.move] })
        : browser.command('Input.dispatchMouseEvent', { type: 'mouseMoved', button: 'left', buttons: 1, x, y: points.look.y });
      const key = type => browser.command('Input.dispatchKeyEvent', { type, code, key: code.at(-1).toLowerCase(),
        windowsVirtualKeyCode: code.charCodeAt(3) });
      if (mobile) await browser.command('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [points.look, points.move] });
      else {
        await key('rawKeyDown');
        await browser.command('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', buttons: 1,
          clickCount: 1, x: points.look.x, y: points.look.y });
      }
      assert(await browser.evaluate('!!window.__hospital.player.drag'), `${label} did not start a drag on the canvas`);
      await moveLook(points.look.x + delta);
      await wait('document.getElementById("streamStatus").dataset.state === "loading" && window.__roaming.draws >= 12');
      const before = await browser.evaluate('window.__hospital.player.yaw');
      await moveLook(points.look.x + delta + 24);
      await browser.evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
      const during = await browser.evaluate(`(() => {
        const { player } = window.__hospital, audit = window.__roaming, status = document.getElementById('streamStatus');
        return { moved: Math.hypot(player.position.x - audit.x, player.position.z - audit.z), yaw: player.yaw,
          dragging: !!player.drag, held: player.keys.has('${code}') || player.pointerKeys.size === 1,
          renders: audit.draws, pending: ${courtyard} ? audit.tasks.some(t => !t.group) : !audit.building.detailRoot,
          cover: +getComputedStyle(document.getElementById('entryFade')).opacity,
          top: status.getBoundingClientRect().top / innerHeight, pointerEvents: getComputedStyle(status).pointerEvents };
      })()`);
      assert(during.pending && during.renders >= 12 && during.cover === 0, `${label} did not render continuously while assets were missing`);
      assert(during.dragging && during.held && during.moved > .10 && before - during.yaw > .04,
        `${label} interrupted held input: ${JSON.stringify({ ...during, before })}`);
      assert(during.top < .2 && during.pointerEvents === 'none', `${label} loading animation is not a passive top indicator`);

      if (mobile) await browser.command('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      else {
        await browser.command('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', buttons: 0, clickCount: 1,
          x: points.look.x + delta + 24, y: points.look.y });
        await key('keyUp');
      }
      await browser.evaluate('window.__roaming.resume()');
      await wait('!document.getElementById("scene").hasAttribute("aria-busy") && document.getElementById("streamStatus").hidden');
      assert(await browser.evaluate(`${courtyard}
        ? window.__roaming.tasks.some(t => window.__hospital.stream.taskReady(t)) : !!window.__roaming.building.detailRoot?.visible`),
      `${label} did not fill in when assets became ready`);
      console.log({ mobile, label, metresDuringLoad: +during.moved.toFixed(2), renderedFrames: during.renders });
    }
    assert.deepEqual(browser.errors, []);
  } finally { await browser.close(); }
}

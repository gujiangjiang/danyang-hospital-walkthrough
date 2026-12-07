import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { browserSession } from './browser-session.mjs';
import { installReviewMapProbe } from './review-viewpoints.mjs';

const results = [];
const offlineOnly = process.env.TEST_OFFLINE === '1';
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  const mode = mobile ? 'touch' : 'desktop';
  const stable = () => browser.evaluate(`new Promise((resolve, reject) => {
    const end = performance.now() + 30000;
    function check() {
      const fade = document.getElementById('entryFade');
      if (!fade.classList.contains('loading') && +getComputedStyle(fade).opacity < .01)
        return requestAnimationFrame(() => requestAnimationFrame(resolve));
      if (performance.now() > end) return reject(new Error('Scene transition timeout'));
      requestAnimationFrame(check);
    } check();
  })`);
  try {
    await browser.navigate(process.env.TEST_URL || 'http://127.0.0.1:5196/');
    let checks = {}, resources, visibility;
    const screenshots = [];
    if (!offlineOnly) {
      checks = await browser.evaluate(`(async () => {
        const THREE = await import('/node_modules/three/build/three.module.js');
        const { checkLobbyStreamVisibility } = await import('/scripts/check_lobby_stream_visibility.mjs');
        return checkLobbyStreamVisibility(window.__hospital, THREE);
      })()`);
      resources = await browser.evaluate(`(async () => {
        const h = window.__hospital, first = h.built[0].floor.views[0];
        const home = () => h.go(1, first.x, first.z, first.lookX, first.lookZ);
        await home(); const initial = h.stream.stats();
        for (let round = 0; round < 3; round++) {
          await h.go(2, 39.5, 22.1, 42, 28); await h.go(2, 45.85, 17.5, 45.85, 22);
          await h.go(1, 42, 27, 42, 23); await h.go(3, 28.15, 18, 29.1, 21); await home();
        }
        const final = h.stream.stats();
        if (final.geometryBytes > initial.geometryBytes * 1.02 || final.canvasBytes > initial.canvasBytes * 1.02)
          throw new Error('Remote lobby resources accumulated across visits');
        return { initial, final, rounds: 3 };
      })()`);
      for (const [name, pose] of Object.entries({
        meeting: [2, 39.5, 22.1, 42, 28, 4.5, .05],
        duty: [2, 46.75, 22.05, 42, 27.5, 4.5, -.55],
        changing: [2, 48.18, 22.05, 42, 27, 4.5, .05],
        upward: [1, 42, 27, 42, 23, 0, .6],
      })) {
        await browser.evaluate(`window.__hospital.go(...${JSON.stringify(pose)})`);
        await stable(); screenshots.push(await browser.capture(`lobby-stream-${mode}-${name}`));
      }
      visibility = await browser.evaluate(`(async () => {
        const THREE = await import('/node_modules/three/build/three.module.js');
        const { checkStreamVisibility } = await import('/scripts/check_stream_visibility.mjs');
        return checkStreamVisibility(window.__hospital, THREE);
      })()`);
    }

    if (offlineOnly) {
      const catalogue = await browser.evaluate('window.__hospital.built.map(b => b.floor.views)');
      await browser.navigate(new URL('../dist/index.html', import.meta.url).href);
      assert.equal(await browser.evaluate('typeof window.__hospital'), 'undefined');
      await browser.evaluate(`(${installReviewMapProbe})([-3.1,-2.75,70.4,49.9]); document.getElementById('enter').click()`);
      const offline = [];
      for (const [floor, name] of [[2, '急诊示教会议室'], [2, '急诊值班室'], [1, '探视门厅'],
        [3, '急诊病房 · 五人间'], [2, '急诊示教会议室']]) {
        await browser.evaluate(`(() => {
          document.getElementById('openGuide').click(); document.querySelectorAll('#guideTabs button')[${floor - 1}].click();
          const button = [...document.querySelectorAll('#viewList button')].find(b => b.querySelector('strong')?.textContent === ${JSON.stringify(name)});
          if (!button) throw new Error('Missing offline room: ' + ${JSON.stringify(name)});
          button.closest('details').open = true; button.click();
        })()`);
        await stable();
        // Turn using ordinary canvas pointer input, not a production debug API.
        let goal;
        for (let correction = 0; correction < 8; correction++) {
          const drag = await browser.evaluate(`(() => {
            const at = window.__auditMapPose, r = document.getElementById('scene').getBoundingClientRect();
            const goal = ${floor === 3} ? at.yaw : Math.atan2(at.x - 42, at.z - ${floor === 1 ? 23 : 28});
            const angle = Math.atan2(Math.sin(at.yaw - goal), Math.cos(at.yaw - goal));
            return { x: r.width / 2, y: r.height / 2,
              dx: Math.max(-r.width * .35, Math.min(r.width * .35, angle / (.00217 * ${mobile ? 1.72 : 1.32}))), angle, goal };
          })()`);
          goal = drag.goal;
          if (Math.abs(drag.angle) < .06) break;
          await browser.command('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', buttons: 1, clickCount: 1, x: drag.x, y: drag.y });
          await browser.command('Input.dispatchMouseEvent', { type: 'mouseMoved', buttons: 1, x: drag.x + drag.dx, y: drag.y });
          await browser.command('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', buttons: 0, clickCount: 1, x: drag.x + drag.dx, y: drag.y });
          // The minimap refreshes at 105 ms, independently of rendered frames.
          await browser.evaluate(`new Promise(resolve => {
            const until = performance.now() + 160;
            function frame() { performance.now() >= until ? resolve() : requestAnimationFrame(frame); } frame();
          })`);
        }
        const expected = catalogue[floor - 1].find(view => view.name === name);
        const observed = await browser.evaluate('window.__auditMapPose');
        assert(Math.hypot(observed.x - expected.x, observed.z - expected.z) < .55, `Offline room did not load: ${name}`);
        assert(Math.abs(Math.atan2(Math.sin(observed.yaw - goal), Math.cos(observed.yaw - goal))) < .12,
          `Offline window-facing orientation failed: ${mode} ${name}, observed=${observed.yaw}, expected=${goal}`);
        offline.push({ floor, name, at: observed });
        screenshots.push(await browser.capture(`lobby-stream-offline-${mode}-${offline.length}`));
      }
      checks.offline = offline;
    }
    assert.deepEqual(browser.errors, []);
    results.push({ mobile, browser: browser.version.product, checks, resources, visibility, screenshots, errors: browser.errors });
  } finally { await browser.close(); }
}
const file = path.join(process.env.TEST_ARTIFACTS || path.join(os.tmpdir(), 'opencode'),
  offlineOnly ? 'lobby-streaming-offline-validation.json' : 'lobby-streaming-validation.json');
fs.writeFileSync(file, JSON.stringify(results, null, 2) + '\n');
console.log(JSON.stringify({ file, results }, null, 2));

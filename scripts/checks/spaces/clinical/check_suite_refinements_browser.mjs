import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { browserSession } from '../../shared/browser-session.mjs';
import { installReviewMapProbe } from '../../shared/review-viewpoints.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const results = [];
const inspect = `(async () => {
  const h = window.__hospital, THREE = await import('/node_modules/three/build/three.module.js');
  const { inPolygon } = await import('/scripts/checks/shared/scene-geometry.mjs');
  const { checkSuiteSupport } = await import('/scripts/checks/spaces/clinical/check_suite_support.mjs');
  const { checkRecoveryRoom } = await import('/scripts/checks/spaces/clinical/check_recovery_room.mjs');
  const { checkClinicalClocks, checkClinicalClockLoop } = await import('/scripts/checks/spaces/clinical/check_clinical_clocks.mjs');
  await h.go(2, 15.94, 34.15, 15.94, 36.5);
  return { support: checkSuiteSupport(h, THREE, inPolygon), recovery: checkRecoveryRoom(h, THREE, inPolygon),
    clocks: checkClinicalClocks(h), renderLoop: await checkClinicalClockLoop(h) };
})()`;

for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  const frames = () => browser.evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))');
  const mode = mobile ? 'touch' : 'desktop';
  try {
    await browser.navigate(new URL('?scene=full', origin).href);
    const full = await browser.evaluate(inspect);
    await browser.navigate(origin);
    const streamed = await browser.evaluate(inspect);
    const rebuilt = await browser.evaluate(`(async () => {
      const h = window.__hospital, previous = h.built[1].detailRoot;
      const v = h.built[2].floor.views[0]; await h.go(3, v.x, v.z, v.lookX, v.lookZ);
      if (h.built[1].detailRoot) throw new Error('二层配套用房未随跨层释放');
      await h.go(2, 15.94, 34.15, 15.94, 36.5);
      if (h.built[1].detailRoot === previous) throw new Error('二层未实际重建');
      const { clinicalControls } = await import('/scripts/checks/spaces/clinical/check_clinical_clocks.mjs');
      const now = new Date(), expected = [now.getHours(), now.getMinutes(), now.getSeconds()].map(n => String(n).padStart(2, '0')).join(':');
      const controls = clinicalControls(h);
      if (controls.length !== 2 || controls.some(c => c.state.currentTime !== expected)) throw new Error('重建后的两块大屏未立即对时');
      return { releasedAndRebuilt: true, currentTime: expected };
    })()`);
    const screenshots = [];
    for (const [name, label] of [['dsa-duty', 'DSA值班室/更衣室（北）'], ['bathroom', 'DSA卫生间/淋浴间'], ['recovery', '恢复区']]) {
      await browser.evaluate(`(async () => { const h = window.__hospital, v = h.built[1].floor.views.find(v => v.name === ${JSON.stringify(label)});
        await h.go(2, v.x, v.z, v.lookX, v.lookZ, 4.5, v.pitch); })()`);
      await frames(); screenshots.push(await browser.capture(`suite-${mode}-${name}`));
    }
    for (const dsa of [false, true]) {
      await browser.evaluate(`(async () => {
        const h = window.__hospital, THREE = await import('/node_modules/three/build/three.module.js');
        const { clinicalControls } = await import('/scripts/checks/spaces/clinical/check_clinical_clocks.mjs');
        h.scene.updateMatrixWorld(true);
        const c = clinicalControls(h).find(c => (c.display.getWorldPosition(new THREE.Vector3()).x > 10) === ${dsa});
        const p = c.display.getWorldPosition(new THREE.Vector3()), n = c.display.getWorldDirection(new THREE.Vector3());
        await h.go(2, p.x + n.x * 1.3, p.z + n.z * 1.3, p.x, p.z, 4.5, 0);
      })()`);
      await frames(); screenshots.push(await browser.capture(`suite-${mode}-${dsa ? 'dsa' : 'or'}-clock`));
    }
    assert.deepEqual(browser.errors, []);

    // Observe the real production canvases without adding a dev scene handle.
    await browser.command('Page.addScriptToEvaluateOnNewDocument', { source: `
      window.__clinicalClockPaints = [];
      const fill = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function(text, x, y, ...rest) {
        if (text === '当前时间' && y === 143) this.canvas.__clinicalClock = true;
        if (this.canvas.__clinicalClock && x === 32 && y === 226) {
          const now = new Date(), expected = [now.getHours(), now.getMinutes(), now.getSeconds()].map(n => String(n).padStart(2, '0')).join(':');
          window.__clinicalClockPaints.push({ current: text, expected });
        }
        return fill.call(this, text, x, y, ...rest);
      };` });
    await browser.navigate(new URL('../../../../dist/index.html', import.meta.url).href);
    assert.equal(await browser.evaluate('typeof window.__hospital'), 'undefined');
    await browser.evaluate(`(${installReviewMapProbe.toString()})([-3.1, -2.75, 70.4, 49.9]);
      document.getElementById('languageSelect').value = 'zh-CN'; document.getElementById('languageSelect').dispatchEvent(new Event('change'));
      document.getElementById('enter').click();`);
    const offline = [];
    for (const [name, x, z] of [['DSA值班室/更衣室（北）', 24.15, 30.65], ['DSA值班室/更衣室（南）', 24.15, 33.05],
      ['DSA卫生间/淋浴间', 25.55, 35.17], ['恢复区', 4.90, 36.20], ['急诊手术室', 4.25, 30.10], ['DSA', 17.90, 42.80]]) {
      const pose = await browser.evaluate(`(async () => {
        document.getElementById('openGuide').click();
        document.querySelectorAll('#guideTabs button')[1].click();
        const button = [...document.querySelectorAll('#viewList button')].find(b => b.querySelector('strong')?.textContent === ${JSON.stringify(name)});
        if (!button) throw new Error('离线地图缺少观察点：' + ${JSON.stringify(name)});
        const index = [...document.querySelectorAll('#viewList button')].indexOf(button);
        button.closest('details').open = true; button.click();
        await new Promise((resolve, reject) => { const end = performance.now() + 30000; function tick() {
          const pose = window.__auditMapPose;
          if (pose && Math.hypot(pose.x - ${x}, pose.z - ${z}) < .02 && !document.querySelector('[aria-busy="true"]')
            && !document.getElementById('guide').open) return resolve();
          if (performance.now() > end) return reject(new Error('离线观察点加载超时')); requestAnimationFrame(tick);
        } tick(); });
        return { name: ${JSON.stringify(name)}, index, pose: window.__auditMapPose };
      })()`);
      offline.push(pose);
    }
    const offlineClocks = await browser.evaluate(`(() => {
      const data = window.__clinicalClockPaints;
      if (data.length < 2 || data.some(p => p.current !== p.expected)) throw new Error('离线中控当前时间未与浏览器同步');
      return { paints: data.length, last: data.at(-1), realCanvasSync: true };
    })()`);
    await frames(); screenshots.push(await browser.capture(`suite-${mode}-offline`));
    assert.deepEqual(browser.errors, []);
    results.push({ mobile, browser: browser.version.product, full, streamed, rebuilt, offline, offlineClocks, screenshots, errors: browser.errors });
  } finally { await browser.close(); }
}
const file = path.join(path.dirname(results[0].screenshots[0]), 'suite-refinements-validation.json');
fs.writeFileSync(file, JSON.stringify(results, null, 2));
console.log(JSON.stringify({ file, results }, null, 2));

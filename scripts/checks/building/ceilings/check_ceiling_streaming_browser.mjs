import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { browserSession } from '../../shared/browser-session.mjs';
import { installReviewMapProbe } from '../../shared/review-viewpoints.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const views = [
  ['hall', [1, 17.157, 43.0, 17.157, 36.60, 0, .30]],
  ['office', [3, 19.1, 18.15, 17.5, 20.58, 9, .62]],
  ['clinic', [1, 4.24, 11.53, 2.86, 9.95, 0, .44]],
  ['corridor', [2, 7.34, 23, 7.34, 30, 4.5, .49]],
  ['dsa', [2, 17.90, 42.80, 17.90, 39.00, 4.5, .44]],
  ['operating', [2, 4.25, 30.10, 1.57, 27.55, 4.5, .46]],
  ['ward', [3, 28.15, 18.0, 29.1, 21.0, 9, .45]],
  ['lobby', [1, 40.8, 28.1, 42.0, 26.1, 0, 1.04]],
  ['office-rebuilt', [3, 19.1, 18.15, 17.5, 20.58, 9, .62]],
];
const offlineViews = [
  [1, '急救大厅'], [3, '医生办公室'], [1, '急诊妇科'], [2, '急诊手术室'],
  [2, 'DSA'], [3, '急诊病房 · 五人间'], [1, '探视门厅'], [3, '医生办公室'],
];

const results = [];
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  const mode = mobile ? 'touch' : 'desktop';
  const stableFrame = () => browser.evaluate(`new Promise((resolve, reject) => {
    const deadline = performance.now() + 30000;
    function frame() {
      if (!document.getElementById('scene').hasAttribute('aria-busy'))
        return requestAnimationFrame(() => requestAnimationFrame(resolve));
      if (performance.now() > deadline) return reject(new Error('Scene transition did not finish'));
      requestAnimationFrame(frame);
    } frame();
  })`);
  try {
    await browser.navigate(origin);
    const visits = [], screenshots = [];
    for (const [name, pose] of views) {
      const info = await browser.evaluate(`(async () => {
        const h = window.__hospital;
        await h.go(...${JSON.stringify(pose)});
        if (!h.stream.nearReady(${pose[0]}, h.player.position)) throw new Error('Ceiling shell or equipment did not load');
        return { lights: h.built[${pose[0] - 1}].lights.length, resources: h.stream.stats() };
      })()`);
      await stableFrame();
      if (['hall', 'office', 'dsa', 'office-rebuilt'].includes(name)) {
        const geometry = await browser.evaluate(`(async () => {
          const { checkCeilings } = await import('/scripts/checks/building/ceilings/check_ceiling_geometry.mjs');
          return checkCeilings(window.__hospital, [${pose[0]}]);
        })()`);
        assert.deepEqual(geometry.collisions, [], `${mode} ${name} ceiling mount conflict`);
        info.geometry = geometry.findings;
      }
      visits.push({ name, ...info });
      screenshots.push(await browser.capture(`ceiling-${mode}-${name}`));
    }
    const controls = await browser.evaluate(`(async () => {
      const h = window.__hospital;
      const dsa = () => [...h.built[1].detailGroups].find(g => g.userData.dsaSuite);
      await h.go(2, 17.9, 42.8, 17.9, 39);
      let group = dsa(); group.userData.dsaSuite.control.setBrightness(.35); group.userData.dsaRoomLighting.setBrightness(.35);
      const base = group.userData.dsaRoomLighting.baseIntensity;
      const phases = [];
      for (const [floor, x, z] of [[2, 63.9, 7.75], [3, 19.91, 18.48]]) {
        await h.go(floor, x, z, x - 2, z);
        await h.go(2, 17.9, 42.8, 17.9, 39);
        group = dsa();
        const lighting = group.userData.dsaRoomLighting;
        if (group.userData.dsaSuite.control.state.brightness !== .35 || lighting.brightness !== .35
          || Math.abs(lighting.material.emissiveIntensity - base * .35) > .00001
          || lighting.lamps.some(light => Math.abs(light.intensity - 1.7 * .35) > .00001))
          throw new Error('DSA ceiling brightness changed after unloading and rebuilding');
        phases.push({ floor, brightness: lighting.brightness, emissive: lighting.material.emissiveIntensity });
      }
      const THREE = await import('/node_modules/three/build/three.module.js');
      h.scene.updateMatrixWorld(true);
      let cabinRays = 0;
      for (const car of h.lifts.cars) for (const x of [-car.cabinWidth * .28, car.cabinWidth * .28]) for (const depth of [.30, .60]) {
        const point = car.cabin.localToWorld(new THREE.Vector3(x, 2.44, -car.depth * depth));
        const ray = new THREE.Raycaster(point.clone().add(new THREE.Vector3(0, -.08, 0)), new THREE.Vector3(0, 1, 0), 0, .11);
        const hit = ray.intersectObject(car.cabin, true)[0];
        if (!hit || Math.abs(hit.point.y - point.y) > .00001 || !(hit.object.material.emissiveIntensity > .3))
          throw new Error(car.id + ' cabin light is missing or protrudes below the ceiling');
        cabinRays++;
      }
      return { phases, cabins: h.lifts.cars.length, cabinRays };
    })()`);

    await browser.evaluate(`document.getElementById('overviewToggle').click()`);
    await browser.evaluate(`new Promise((resolve, reject) => {
      const until = performance.now() + 30000;
      function check() {
        if (document.body.classList.contains('floor-overview')) return resolve();
        if (performance.now() > until) return reject(new Error('Overview did not open'));
        requestAnimationFrame(check);
      } check();
    })`);
    assert.equal(await browser.evaluate('window.__hospital.built[1].overhead.visible'), false);
    await browser.evaluate(`document.getElementById('overviewToggle').click()`);
    assert.equal(await browser.evaluate('window.__hospital.built[1].overhead.visible'), true);
    assert.deepEqual(browser.errors, []);

    // Exercise the published file through its real room catalogue and pointer
    // input. The minimap probe reads the painted position without an app API.
    const catalogue = await browser.evaluate('window.__hospital.built.map(b => b.floor.views)');
    await browser.navigate(new URL('../../../../dist/index.html', import.meta.url).href);
    assert.equal(await browser.evaluate('typeof window.__hospital'), 'undefined');
    await browser.evaluate(`(${installReviewMapProbe})([-3.1,-2.75,70.4,49.9]); document.getElementById('enter').click();`);
    const offline = [];
    for (const [floor, name] of offlineViews) {
      await browser.evaluate(`(() => {
        document.getElementById('openGuide').click();
        document.querySelectorAll('#guideTabs button')[${floor - 1}].click();
        const button = [...document.querySelectorAll('#viewList button')].find(b => b.querySelector('strong')?.textContent === ${JSON.stringify(name)});
        if (!button) throw new Error('Missing offline room: ' + ${JSON.stringify(name)});
        button.closest('details').open = true; button.click();
      })()`);
      await stableFrame();
      const at = await browser.evaluate('window.__auditMapPose');
      const expected = catalogue[floor - 1].find(view => view.name === name);
      assert(Math.hypot(at.x - expected.x, at.z - expected.z) < .55, `Offline room is not ready: ${name}`);
      const canvas = await browser.evaluate('(() => { const r = document.getElementById("scene").getBoundingClientRect(); return { x:r.width/2, y:r.height/2 }; })()');
      const x = canvas.x, y = canvas.y;
      await browser.command('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', buttons: 1, clickCount: 1, x, y });
      await browser.command('Input.dispatchMouseEvent', { type: 'mouseMoved', buttons: 1, x, y: y - (mobile ? 145 : 190) });
      await browser.command('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', buttons: 0, clickCount: 1, x, y: y - (mobile ? 145 : 190) });
      await stableFrame();
      offline.push({ floor, name, at });
      if (['急救大厅', '医生办公室', '探视门厅'].includes(name))
        screenshots.push(await browser.capture(`ceiling-offline-${mode}-${floor}-${offline.length}`));
    }
    assert.deepEqual(browser.errors, []);
    results.push({ mobile, browser: browser.version.product, visits, controls, offline, screenshots, errors: browser.errors });
  } finally { await browser.close(); }
}
const file = path.join(process.env.TEST_ARTIFACTS || path.dirname(results[0].screenshots[0]), 'ceiling-streaming-validation.json');
fs.writeFileSync(file, JSON.stringify(results, null, 2));
console.log(JSON.stringify({ file, results: results.map(r => ({ mobile: r.mobile, visits: r.visits.length,
  offline: r.offline.length, controls: r.controls, errors: r.errors })) }, null, 2));

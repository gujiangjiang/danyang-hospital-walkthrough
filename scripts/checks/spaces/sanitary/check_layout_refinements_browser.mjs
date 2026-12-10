import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { browserSession } from '../../shared/browser-session.mjs';
import { installReviewMapProbe } from '../../shared/review-viewpoints.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const results = [];
let output;
const poses = [
  ['ground', [1, 57.15, 1.80, 59.3, 2.5, 0, -.10], 'changing', ['ground']],
  ['women', [2, 49.5, 18.6, 48.1, 20.0, 4.5, -.10], 'changing', ['women']],
  ['men', [2, 54, 16.6, 53.263, 17.087, 4.5, -.10], 'changing', ['men']],
  ['meeting', [2, 35.50, 21.77, 43.6, 19.66, 4.5, -.12], 'meeting'],
  ['stage', [2, 41.28, 17.8, 43.1, 20.4, 4.5, -.20], 'meeting'],
  ['dsa-duty', [2, 24.15, 30.65, 24.5, 31.8, 4.5, -.15], 'changing', ['dsa-north', 'dsa-south']],
  ['dsa-joints', [2, 25.4, 35.15, 26.0, 36.1, 4.5, .14], 'dsa'],
  ['eicu-joints', [3, 12.48, 37.55, 13.11, 38.13, 9, .10], 'eicu'],
];
const snapshot = `(() => {
  const h = window.__hospital, records = []; h.scene.updateMatrixWorld(true);
  for (const world of h.built) world.group.traverse(o => {
    const c = o.userData.changingLocker;
    const kind = c ? 'changing' : o.userData.meetingFurniture ? 'meeting'
      : o.userData.dsaBathroomPartition ? 'dsa' : o.userData.eicuPartition ? 'eicu' : null;
    if (!kind) return;
    const box = new window.__layoutThree.Box3().setFromObject(o);
    const round = a => a.map(n => +n.toFixed(5));
    records.push({ kind, id: c?.id, name: o.name,
      at: round(o.getWorldPosition(new window.__layoutThree.Vector3()).toArray()),
      normal: round(o.getWorldDirection(new window.__layoutThree.Vector3()).toArray()),
      min: round(box.min.toArray()), max: round(box.max.toArray()) });
  });
  return records.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
})()`;

for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  output = browser.output;
  const mode = mobile ? 'touch' : 'desktop';
  const images = [];
  const stable = () => browser.evaluate(`new Promise((resolve, reject) => {
    const end = performance.now() + 30000;
    function tick() {
      if (!document.getElementById('scene').hasAttribute('aria-busy'))
        return requestAnimationFrame(() => requestAnimationFrame(resolve));
      if (performance.now() > end) return reject(new Error('Scene transition timeout'));
      requestAnimationFrame(tick);
    } tick();
  })`);
  const capture = async name => {
    const { data } = await browser.command('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
    const file = path.join(browser.output, `${mode}-${name}.jpg`);
    fs.writeFileSync(file, Buffer.from(data, 'base64')); images.push(path.basename(file));
  };
  try {
    await browser.navigate(new URL('?scene=full', origin).href);
    const full = await browser.evaluate(`(async () => {
      const h = window.__hospital, T = await import('/node_modules/three/build/three.module.js');
      window.__layoutThree = T;
      const { inPolygon } = await import('/scripts/checks/shared/scene-geometry.mjs');
      const { RESTROOMS, restroomAtDoor } = await import('/src/spaces/restrooms/public-layouts.js');
      const { checkChangingRooms, checkChangingBathrooms } = await import('/scripts/checks/spaces/staff/check_changing_rooms.mjs');
      const { CHANGING_BATHROOMS } = await import('/src/spaces/staff/changing/bathrooms.js');
      const { MAT } = await import('/src/render/materials/palette.js');
      const { checkCareSpaces } = await import('/scripts/checks/spaces/critical-care/check_care_spaces.mjs');
      const { checkRestroomSigns } = await import('/scripts/checks/wayfinding/check_restroom_signs.mjs');
       const { checkRestroomJoints, checkWallShowers } = await import('/scripts/checks/spaces/sanitary/check_restroom_joints.mjs');
       const { finish } = await import('/src/render/materials/finishes.js');
      const { checkSuiteSupport } = await import('/scripts/checks/spaces/clinical/check_suite_support.mjs');
      const { checkEicuRestroom } = await import('/scripts/checks/spaces/sanitary/check_eicu_restroom.mjs');
      return { changing: checkChangingRooms(h, T, inPolygon),
        changingBathrooms: checkChangingBathrooms(h, T, CHANGING_BATHROOMS, MAT.wallTile), care: checkCareSpaces(h, T),
         signs: checkRestroomSigns(h, T, RESTROOMS, restroomAtDoor), joints: checkRestroomJoints(h, T),
         showerMounts: checkWallShowers(h, T, MAT.wallTile, finish.panel),
        dsa: checkSuiteSupport(h, T, inPolygon), eicu: checkEicuRestroom(h, T, RESTROOMS) };
    })()`);
    const reference = await browser.evaluate(snapshot);
    const catalogue = await browser.evaluate('window.__hospital.built.map(b => b.floor.views)');
    await browser.navigate(origin);
    await browser.evaluate(`import('/node_modules/three/build/three.module.js').then(T => { window.__layoutThree = T; })`);
    const streamed = [];
    for (const [name, pose, kind, ids] of [...poses, poses[0], poses[3]]) {
      await browser.evaluate(`window.__hospital.go(...${JSON.stringify(pose)})`);
      await stable();
      const matches = item => item.kind === kind && (!ids || ids.includes(item.id));
      const actual = (await browser.evaluate(snapshot)).filter(matches), expected = reference.filter(matches);
      assert(expected.length > 0);
      assert.deepEqual(actual, expected, `Streamed layout changed after load/revisit: ${mode}/${name}`);
      streamed.push({ name, objects: actual.length });
      if (streamed.length <= poses.length) await capture(name);
    }
    await browser.evaluate('window.__hospital.go(2, 7.8, 10.53, 6, 10.53, 4.5, .10)');
    await stable();
    await capture('restroom-header');
    // Read the actual floor-specific entry header through the development scene.
    const headers = await browser.evaluate(`(() => {
      const h = window.__hospital, signs = []; h.built[1].group.traverse(o => {
        if (o.userData.sign && /^(2-men|2-women|2-accessible) · /.test(o.name)) signs.push(o.name);
      }); return signs;
    })()`);
    assert.equal(headers.length, 5);
    assert(!headers.some(name => name.includes('入口标识')));
    assert.deepEqual(browser.errors, []);

    await browser.navigate(new URL('../../../../dist/index.html', import.meta.url).href);
    assert.equal(await browser.evaluate('typeof window.__hospital'), 'undefined');
    await browser.evaluate(`(${installReviewMapProbe.toString()})([-3.1, -2.75, 70.4, 49.9]);
      document.getElementById('enter').click();`);
    const offline = [];
    for (const name of ['男更衣室', '急诊示教会议室', 'DSA值班室/更衣室（北）', 'DSA值班室/更衣室（南）', 'DSA卫生间/淋浴间']) {
      const expected = catalogue[1].find(view => view.name === name);
      await browser.evaluate(`(() => {
        document.getElementById('openGuide').click(); document.querySelectorAll('#guideTabs button')[1].click();
        const button = [...document.querySelectorAll('#viewList button')].find(b => b.querySelector('strong')?.textContent === ${JSON.stringify(name)});
        if (!button) throw new Error('Missing offline room: ' + ${JSON.stringify(name)});
        button.closest('details').open = true; button.click();
      })()`);
      await stable();
      const observed = await browser.evaluate('window.__auditMapPose');
      assert(Math.hypot(observed.x - expected.x, observed.z - expected.z) < .05, `Offline viewpoint position: ${name}`);
      const yaw = Math.atan2(expected.x - expected.lookX, expected.z - expected.lookZ);
      assert(Math.abs(Math.atan2(Math.sin(observed.yaw - yaw), Math.cos(observed.yaw - yaw))) < .02,
        `Offline viewpoint direction: ${name}`);
      offline.push({ name, observed });
      if (name === '男更衣室' || name === '急诊示教会议室' || name === 'DSA卫生间/淋浴间')
        await capture('offline-' + offline.length);
    }
    assert.deepEqual(browser.errors, []);
    results.push({ mobile, browser: browser.version.product, full, streamed, headers, offline, images, errors: browser.errors });
  } finally { await browser.close(); }
}
const file = path.join(output, 'layout-refinements-validation.json');
fs.writeFileSync(file, JSON.stringify(results, null, 2) + '\n');
console.log(JSON.stringify({ file, results }, null, 2));

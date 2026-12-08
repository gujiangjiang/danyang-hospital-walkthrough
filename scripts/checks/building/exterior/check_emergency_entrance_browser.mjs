import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { browserSession } from '../../shared/browser-session.mjs';
import { installReviewMapProbe } from '../../shared/review-viewpoints.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const results = [];
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  const frames = ms => browser.evaluate(`new Promise(resolve=>{
    const end=performance.now()+${ms};function tick(){
      if(performance.now()>=end)return resolve();requestAnimationFrame(tick);}tick();})`);
  try {
    await browser.navigate(new URL('?scene=full', origin).href);
    const full = await browser.evaluate(`(async()=>{
      const h=window.__hospital,THREE=await import('/node_modules/three/build/three.module.js');
      const {checkEmergencyEntrance,checkPharmacyAccess,checkEntranceLink}=await import('/scripts/checks/building/exterior/check_outdoor.mjs');
      return {emergency:await checkEmergencyEntrance(h,THREE),
        pharmacy:checkPharmacyAccess(h,THREE),link:checkEntranceLink(h,THREE)};
    })()`);
    await browser.navigate(origin);
    const streaming = await browser.evaluate(`(async()=>{
      const h=window.__hospital,THREE=await import('/node_modules/three/build/three.module.js');
      const {checkEmergencyEntrance}=await import('/scripts/checks/building/exterior/check_outdoor.mjs');
      const first=await checkEmergencyEntrance(h,THREE),world=h.built[0],root=world.detailRoot;
      const view=h.built[1].floor.views[0];await h.go(2,view.x,view.z,view.lookX,view.lookZ);
      if(world.detailRoot)throw new Error('一层建筑未释放，无法覆盖重建');
      const rebuilt=await checkEmergencyEntrance(h,THREE);
      if(!world.detailRoot||world.detailRoot===root)throw new Error('一层建筑未实际重建');
      await h.go(1,17.157,45.9,17.157,43.799,-.021,-.20);
      return {first,rebuilt};
    })()`);
    await frames(180);
    const screenshot = await browser.capture(`emergency-${mobile ? 'mobile' : 'desktop'}-outside`);
    assert.deepEqual(browser.errors, []);

    // Exercise the delivered single-file app using ordinary input. Observe its
    // real minimap marker; no development interface is added to the artifact.
    await browser.navigate(new URL('../../../../dist/index.html', import.meta.url).href);
    assert.equal(await browser.evaluate('typeof window.__hospital'), 'undefined');
    await browser.evaluate(`(${installReviewMapProbe.toString()})([-3.1,-2.75,70.4,49.9]);
      document.getElementById('enter').click()`);
    await frames(180);
    const offline = {};
    for (const [code, target, direction] of [['KeyS', 45.5, 1], ['KeyW', 42.7, -1]]) {
      let point;
      if (mobile) {
        point = await browser.evaluate(`(()=>{const r=document.querySelector('[data-move="${code}"]').getBoundingClientRect();
          return {x:r.x+r.width/2,y:r.y+r.height/2,id:1};})()`);
        await browser.command('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
      }
      let reached = false;
      try {
        for (let i = 0; i < 24; i++) {
          if (!mobile) await browser.command('Input.dispatchKeyEvent', {
            type: 'keyDown', code, key: code === 'KeyS' ? 's' : 'w', autoRepeat: i > 0,
          });
          await frames(180);
          const pose = await browser.evaluate('({...window.__auditMapPose})');
          if ((pose.z - target) * direction >= 0) { offline[direction > 0 ? 'outside' : 'inside'] = pose; reached = true; break; }
        }
      } finally {
        if (mobile) await browser.command('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        else await browser.command('Input.dispatchKeyEvent', { type: 'keyUp', code, key: code === 'KeyS' ? 's' : 'w' });
      }
      assert(reached, `离线急诊入口无法实际往返：${code}`);
    }
    assert(Math.abs(offline.outside.x - 17.157) < .01 && Math.abs(offline.inside.x - 17.157) < .01);
    assert.deepEqual(browser.errors, []);
    results.push({ mobile, browser: browser.version.product, full, streaming, offline, screenshot, errors: browser.errors });
  } finally { await browser.close(); }
}
const file = path.join(process.env.TEST_ARTIFACTS || path.dirname(results[0].screenshot),
  'emergency-entrance-validation.json');
fs.writeFileSync(file, JSON.stringify(results, null, 2));
console.log(JSON.stringify({ file, results }, null, 2));

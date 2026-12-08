import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { browserSession } from '../../shared/browser-session.mjs';
import { installReviewMapProbe } from '../../shared/review-viewpoints.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const offlineOnly = process.argv.includes('--offline');
const results = [];
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  const stableFrame = () => browser.evaluate(`new Promise((resolve,reject)=>{const end=performance.now()+30000;function check(){
    if(!document.getElementById('scene').hasAttribute('aria-busy'))return requestAnimationFrame(resolve);
    if(performance.now()>end)return reject(new Error('场景加载超时'));requestAnimationFrame(check);}check();})`);
  try {
    let full, streaming;
    const screenshots = [];
    if (!offlineOnly) {
      await browser.navigate(new URL('?scene=full', origin).href);
      full = await browser.evaluate(`(async()=>{
        const h=window.__hospital,THREE=await import('/node_modules/three/build/three.module.js');
        const geometry=await import('/scripts/checks/shared/scene-geometry.mjs'),stairs=await fetch('/src/data/config/stairs.json').then(r=>r.json());
        const {checkFacadeSlabConflicts,checkCourtyardBandRendering,checkShortFacadeFaces,checkFacadeCoverage}=await import('/scripts/checks/building/surfaces/check_render_stability.mjs');
        const {checkExteriorJoints}=await import('/scripts/checks/building/exterior/check_facade.mjs');
        const {checkStairEnclosures}=await import('/scripts/checks/building/stairs/check_stair_enclosures.mjs');
        const {checkLobbyEnclosures}=await import('/scripts/checks/spaces/public/check_lobby_enclosures.mjs');
        return {conflicts:checkFacadeSlabConflicts(h,THREE),courtyard:checkCourtyardBandRendering(h,THREE),
          shortFaces:checkShortFacadeFaces(h,THREE,geometry.polygonEdges,geometry.inPolygon),
          coverage:checkFacadeCoverage(h,THREE),
          joints:checkExteriorJoints(h,THREE,geometry.polygonEdges,geometry.facadeSegments,geometry.inPolygon),
          stairs:checkStairEnclosures(h,THREE,stairs,geometry),lobby:checkLobbyEnclosures(h,THREE,geometry)};
      })()`);
      await browser.navigate(origin);
      streaming = await browser.evaluate(`(async()=>{
        const h=window.__hospital,THREE=await import('/node_modules/three/build/three.module.js');
        const {checkFacadeSlabConflicts,checkCourtyardBandRendering}=await import('/scripts/checks/building/surfaces/check_render_stability.mjs');
        const result=[];
        for(const floor of [1,2,3,1]){
          const v=h.built[floor-1].floor.views[0];await h.go(floor,v.x,v.z,v.lookX,v.lookZ);
          result.push({floor,conflicts:checkFacadeSlabConflicts(h,THREE),courtyard:checkCourtyardBandRendering(h,THREE)});
        }
        return result;
      })()`);
      for (const [name, pose] of Object.entries({
        courtyard: [1, 12, 23.4, 16.5, 29.5, -.35, .48],
        'courtyard-corner': [1, 10.9, 26.2, 16.4, 29.5, -.35, .48],
        'opposite-corner': [1, 15.1, 26.9, 16.4, 22.4, -.35, .61],
      })) {
        await browser.evaluate(`window.__hospital.go(...${JSON.stringify(pose)})`);
        await stableFrame();
        screenshots.push(await browser.capture(`flicker-${mobile ? 'mobile' : 'desktop'}-${name}`));
      }
      // The supplied image is a narrow desktop view (keyboard hint visible).
      // Exercise that viewport with the desktop rendering path as well.
      if (!mobile) {
        await browser.command('Emulation.setDeviceMetricsOverride', {
          width: 432, height: 879, deviceScaleFactor: 1, mobile: false,
        });
        await browser.evaluate('window.__hospital.go(1,10.9,24.7,16.4,29.5,-.35,.44)');
        await stableFrame();
        screenshots.push(await browser.capture('flicker-desktop-portrait'));
      }
    }
    await browser.command('Network.enable');
    await browser.command('Network.emulateNetworkConditions', { offline: true, latency: 0,
      downloadThroughput: 0, uploadThroughput: 0 });
    await browser.navigate(new URL('../../../../dist/index.html', import.meta.url).href);
    assert.equal(await browser.evaluate('typeof window.__hospital'), 'undefined');
    await browser.evaluate(`(${installReviewMapProbe.toString()})([-3.1,-2.75,70.4,49.9]);document.getElementById('enter').click()`);
    const offline = [];
    for (const [floor, name, x, z] of [
      [1, '抢救室谈话间', 11.24, 30.925], [2, '成人输液区', 25.38, 23.7],
      [3, '医生办公室', 19.91, 18.48], [1, '抢救室谈话间', 11.24, 30.925],
    ]) {
      await browser.evaluate(`(()=>{document.getElementById('openGuide').click();
        document.querySelectorAll('#guideTabs button')[${floor - 1}].click();
        const button=[...document.querySelectorAll('#viewList button')].find(b=>b.querySelector('strong')?.textContent===${JSON.stringify(name)});
         if(!button)throw new Error('离线目录缺少房间：'+${JSON.stringify(name)});
         button.closest('details').open=true;button.click();})()`);
      const at = await browser.evaluate(`new Promise((resolve,reject)=>{const end=performance.now()+30000;function check(){
         const p=window.__auditMapPose;
         if(document.getElementById('streamStatus').dataset.state==='failed')return reject(new Error('离线房间加载失败'));
         if(p&&Math.hypot(p.x-${x},p.z-${z})<.05&&!document.getElementById('guide').open
           &&!document.getElementById('scene').hasAttribute('aria-busy'))return resolve(p);
         if(performance.now()>end)return reject(new Error('离线房间跳转超时：'+${JSON.stringify(name)}));requestAnimationFrame(check);}check();})`);
      offline.push({ floor, name, at });
    }
    assert.equal(await browser.evaluate('navigator.onLine'), false);
    screenshots.push(await browser.capture(`flicker-${mobile ? 'mobile' : 'desktop'}-offline`));
    assert.deepEqual(browser.errors, []);
    results.push({ mobile, browser: browser.version.product, full, streaming, offline, screenshots, errors: browser.errors });
  } finally { await browser.close(); }
}
const file = path.join(process.env.TEST_ARTIFACTS || path.dirname(results[0].screenshots[0]), `facade-flicker-${offlineOnly ? 'offline' : 'validation'}.json`);
fs.writeFileSync(file, JSON.stringify(results, null, 2) + '\n');
console.log(JSON.stringify({ file, results }, null, 2));

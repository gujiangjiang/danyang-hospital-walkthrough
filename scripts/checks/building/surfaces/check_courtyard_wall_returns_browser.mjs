import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { browserSession } from '../../shared/browser-session.mjs';
import { installReviewMapProbe } from '../../shared/review-viewpoints.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const cad = JSON.parse(fs.readFileSync(new URL('../../../../docs/building/openings/glazing/courtyard-flush/wall-faces-cad.json', import.meta.url)));
const offlineOnly = process.argv.includes('--offline');
const results = [];
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  try {
    const screenshots = [], streamed = [], offline = [];
    const mode = mobile ? 'mobile' : 'desktop';
    let full;
    if (!offlineOnly) {
      await browser.navigate(new URL('?scene=full', origin).href);
      console.error(`${mode}: measuring original courtyard CAD faces in the full scene`);
      full = await browser.evaluate(`(async()=>{
        const h=window.__hospital,THREE=await import('/node_modules/three/build/three.module.js');
        await h.go(1,14.6,23.1,16.3,22.4,-.023,-.16);
        const {checkCourtyardWallReturns,checkCourtyardCadFaces}=await import('/scripts/checks/building/surfaces/check_courtyard_wall_returns.mjs');
        const {checkCourtyardWindows}=await import('/scripts/checks/building/surfaces/check_surfaces.mjs');
        return {cad:checkCourtyardCadFaces(h,THREE,${JSON.stringify(cad.faces)}),
          returns:checkCourtyardWallReturns(h,THREE),windows:checkCourtyardWindows(h,THREE)};
      })()`);
      await browser.navigate(origin);
      for (const floor of [1, 2, 3, 1]) {
        console.error(`${mode}: measuring detailed ${floor}F and the other two distant shells`);
        streamed.push(await browser.evaluate(`(async()=>{
          const h=window.__hospital,THREE=await import('/node_modules/three/build/three.module.js');
          const {checkCourtyardWallReturns,checkCourtyardCadFaces}=await import('/scripts/checks/building/surfaces/check_courtyard_wall_returns.mjs');
          const v=h.built[${floor - 1}].floor.views[0];await h.go(${floor},v.x,v.z,v.lookX,v.lookZ);
          if(h.built.some((b,i)=>i!==${floor - 1}&&b.detailRoot))throw new Error('旧楼层未释放');
          return {floor:${floor},cad:checkCourtyardCadFaces(h,THREE,${JSON.stringify(cad.faces)}),
            returns:checkCourtyardWallReturns(h,THREE,{collisions:false,walking:false})};
        })()`));
      }
      await browser.evaluate('window.__hospital.go(1,14.6,23.1,16.3,22.4,-.023,-.16)');
      await browser.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
      screenshots.push(await browser.capture(`courtyard-return-${mode}-1f`));
      await browser.evaluate(`(async()=>{
        const h=window.__hospital;await h.go(1,9.3,17.569810375313242,10,17.87,-.023,.9652728265625043);
        h.player.moveTo(8.999650961349785,17.569810375313242,-.023,
          8.999650961349785-Math.sin(-1.8652508237222118),17.569810375313242-Math.cos(-1.8652508237222118),.9652728265625043);
      })()`);
      await browser.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
      screenshots.push(await browser.capture(`courtyard-upper-${mode}-upward`));
      await browser.evaluate(`window.__hospital.ui.guide(1);document.getElementById('cadMode').click()`);
      assert.equal(await browser.evaluate(`document.getElementById('cadMode').getAttribute('aria-pressed')`), 'true');
      await browser.evaluate(`document.getElementById('guide').close()`);
    } else {
      console.error(`${mode}: checking the production offline file through real map controls`);
      await browser.navigate(new URL('../../../../dist/index.html', import.meta.url).href);
      assert.equal(await browser.evaluate('typeof window.__hospital'), 'undefined');
      await browser.evaluate(`(${installReviewMapProbe.toString()})([-3.1,-2.75,70.4,49.9]);document.getElementById('enter').click()`);
      for (const [floor, name, target] of [[1, '抢救室', [19.73, 26.28]], [2, '儿童输液区', [23.3, 10.55]], [3, 'EICU', [3.12, 22.5]]]) {
        await browser.evaluate(`(async()=>{
          document.getElementById('openGuide').click();document.querySelectorAll('#guideTabs button')[${floor - 1}].click();
          const b=[...document.querySelectorAll('#viewList button')].find(b=>b.querySelector('strong')?.textContent===${JSON.stringify(name)});
          if(!b)throw new Error('离线地图缺少'+${JSON.stringify(name)});
          b.closest('details').open=true;b.click();
          await new Promise((r,reject)=>{const end=performance.now()+30000;function tick(){
            const p=window.__auditMapPose;
            if(p&&Math.hypot(p.x-${target[0]},p.z-${target[1]})<.025&&!document.getElementById('guide').open
              &&!document.getElementById('scene').hasAttribute('aria-busy'))return r();
            if(performance.now()>end)return reject(new Error('离线跳转未到达目标位置'));
            requestAnimationFrame(tick);}tick();});
        })()`);
        await browser.evaluate(`document.getElementById('openGuide').click();document.getElementById('cadMode').click()`);
        assert.equal(await browser.evaluate(`document.getElementById('cadMode').getAttribute('aria-pressed')`), 'true');
        await browser.evaluate(`document.getElementById('cadMode').click();document.getElementById('guide').close()`);
        const pose = await browser.evaluate('({...window.__auditMapPose})');
        assert.ok(Math.hypot(pose.x - target[0], pose.z - target[1]) < .025);
        offline.push({ floor, name, pose });
        screenshots.push(await browser.capture(`courtyard-offline-${mode}-${floor}f`));
      }
    }
    assert.deepEqual(browser.errors, []);
    results.push({ mobile, browser: browser.version.product, full, streamed, offline, cadMap: true, screenshots, errors: browser.errors });
  } finally { await browser.close(); }
}
const file = path.join(process.env.TEST_ARTIFACTS || path.dirname(results[0].screenshots[0]), `courtyard-wall-${offlineOnly ? 'offline' : 'returns'}-validation.json`);
fs.writeFileSync(file, JSON.stringify(results, null, 2) + '\n');
console.log(JSON.stringify({ file, results }, null, 2));

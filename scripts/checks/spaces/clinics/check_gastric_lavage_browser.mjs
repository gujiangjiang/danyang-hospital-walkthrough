import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { browserSession } from '../../shared/browser-session.mjs';
import { installReviewMapProbe } from '../../shared/review-viewpoints.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const results = [];
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  const check = () => browser.evaluate(`(async()=>{
    const THREE=await import('/node_modules/three/build/three.module.js');
    return (await import('/scripts/checks/spaces/clinics/check_gastric_lavage.mjs')).checkGastricLavage(window.__hospital,THREE);
  })()`);
  const frames = () => browser.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  try {
    await browser.navigate(new URL('?scene=full', origin).href);
    const full = await check();
    await browser.navigate(origin);
    const streaming = await check();
    const reentry = await browser.evaluate(`(async()=>{
      const h=window.__hospital,world=h.built[0],previous=world.detailRoot;
      const v=h.built[1].floor.views[0];await h.go(2,v.x,v.z,v.lookX,v.lookZ);
      if(world.detailRoot)throw new Error('跨层后洗胃室建筑未释放');
      const THREE=await import('/node_modules/three/build/three.module.js');
      const result=await (await import('/scripts/checks/spaces/clinics/check_gastric_lavage.mjs')).checkGastricLavage(h,THREE);
      if(world.detailRoot===previous)throw new Error('未实际重建洗胃室');
      return result;
    })()`);
    await frames();
    const mode = mobile ? 'touch' : 'desktop';
    const screenshots = [await browser.capture(`lavage-${mode}-overview`)];
    for (const [name, pose] of [
      ['entry-after', [1, 32.7, 28.8, 32.5, 26.7, 0, -.15]],
      ['west-entrances', [1, 28.52, 26.08, 31.2, 26.08, 0, .13]],
      ['connecting-door', [1, 32.46, 27.31, 33.9195, 26.101, 0, .19]],
    ]) {
      await browser.evaluate(`window.__hospital.go(...${JSON.stringify(pose)})`);
      await frames(); screenshots.push(await browser.capture(`lavage-${mode}-${name}`));
    }
    assert.deepEqual(browser.errors, []);

    // Read the actual offline minimap after the new catalogue entry is clicked.
    await browser.navigate(new URL('../../../../dist/index.html', import.meta.url).href);
    assert.equal(await browser.evaluate('typeof window.__hospital'), 'undefined');
    await browser.evaluate(`(${installReviewMapProbe.toString()})([-3.1,-2.75,70.4,49.9]);
      document.getElementById('enter').click();document.getElementById('openGuide').click();
      const button=[...document.querySelectorAll('#viewList button')]
        .find(b=>b.querySelector('strong')?.textContent==='洗胃室');
      if(!button)throw new Error('离线地图缺少洗胃室');
      button.closest('details').open=true;button.click();`);
    const offline = await browser.evaluate(`new Promise((resolve,reject)=>{
      const end=performance.now()+30000;function tick(){const p=window.__auditMapPose;
        if(p&&Math.hypot(p.x-32.43,p.z-27.63)<.02&&!document.querySelector('[aria-busy="true"]'))return resolve(p);
        if(performance.now()>end)return reject(new Error('离线洗胃室地图跳转超时'));
        requestAnimationFrame(tick);}tick();})`);
    screenshots.push(await browser.capture(`lavage-${mode}-offline`));
    assert.deepEqual(browser.errors, []);
    results.push({ mobile, browser: browser.version.product, full, streaming, reentry, offline,
      screenshots, errors: browser.errors });
  } finally { await browser.close(); }
}
const file = path.join(process.env.TEST_ARTIFACTS || path.dirname(results[0].screenshots[0]), 'gastric-lavage-validation.json');
fs.writeFileSync(file, JSON.stringify(results, null, 2));
console.log(JSON.stringify({ file, results }, null, 2));

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { browserSession } from '../../shared/browser-session.mjs';
import { installReviewMapProbe } from '../../shared/review-viewpoints.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const results = [];
let output;
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile }), mode = mobile ? 'touch' : 'desktop', images = [];
  output = browser.output;
  const go = pose => browser.evaluate(`window.__hospital.go(...${JSON.stringify(pose)})`);
  const capture = async name => {
    await browser.evaluate(`new Promise((resolve,reject)=>{
      const end=performance.now()+15000;function tick(){
        if(!document.querySelector('[aria-busy="true"]')&&document.getElementById('streamStatus').hidden)
          return requestAnimationFrame(()=>requestAnimationFrame(resolve));
        if(performance.now()>end)return reject(Error('场景未就绪'));requestAnimationFrame(tick);
      }tick();})`);
    const { data } = await browser.command('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
    const file = `${mode}-${name}.jpg`;
    fs.writeFileSync(path.join(output, file), Buffer.from(data, 'base64')); images.push(file);
  };
  const check = async unit => browser.evaluate(`(async()=>{
    const h=window.__hospital,T=await import('/node_modules/three/build/three.module.js');
    const c=await import('/scripts/checks/spaces/public/check_reception_furniture.mjs');
    return ${unit === 'guide' ? '{counter:c.checkGuideCounter(h,T),header:c.checkGuideHeader(h,T)}'
      : '{counter:c.checkTriageCounter(h,T),header:c.checkTriageHeader(h,T)}'};
  })()`);
  try {
    await browser.navigate(new URL('?scene=full', origin).href);
    const geometry = await browser.evaluate(`(async()=>{
      const h=window.__hospital,T=await import('/node_modules/three/build/three.module.js');
      const {checkReceptionFurniture}=await import('/scripts/checks/spaces/public/check_reception_furniture.mjs');
      return checkReceptionFurniture(h,T);
    })()`);
    await browser.navigate(origin);
    const catalogue = await browser.evaluate('window.__hospital.built.map(b=>b.floor.views)');
    const streaming = {};
    for (const [name, pose] of Object.entries({
      'guide-front': [1, 43.0, 19.25, 46.65, 19.25, 0, .015],
      'guide-mounts': [1, 45.10, 19.20, 46.44, 19.20, 0, .72],
      'guide-low': [1, 45.05, 17.9, 46.85, 17.9, -.47, -.16],
      'guide-corner': [1, 46.8, 22.8, 47.35, 21.35, 0, -.25],
      'guide-staff': [1, 48.6, 19.1, 46.8, 19.0, 0, -.22],
      'triage-front': [1, 21.93, 38.70, 24.32, 41.09, 0, .02],
      'triage-low': [1, 22.56, 41.07, 23.13, 41.64, -.47, -.12],
      'triage-angle': [1, 23.1, 38.3, 24.05, 40.95, 0, -.16],
    })) {
      assert(await go(pose), '观察点未就绪：' + name); await capture(name);
      if (name === 'guide-front') streaming.guide = await check('guide');
      if (name === 'triage-front') streaming.triage = await check('triage');
    }
    assert(await go([3, 62.1, 16.65, 64, 16.8, 9]));
    streaming.disposed = await browser.evaluate(`!['导医 · 圆角高低工作台','导医 · 双面吊牌',
      '预检分诊 · 双层工作台','预检分诊 · 双面吊牌'].some(name=>window.__hospital.built[0].group.getObjectByName(name))`);
    assert(streaming.disposed, '离开楼层后两处服务台须释放');
    assert(await go([1, 43.0, 19.25, 46.65, 19.25, 0, .015])); await check('guide');
    assert(await go([1, 21.93, 38.70, 24.32, 41.09, 0, .02])); await check('triage');
    streaming.reloaded = true;

    await browser.command('Network.enable');
    await browser.command('Network.emulateNetworkConditions', { offline: true, latency: 0,
      downloadThroughput: 0, uploadThroughput: 0 });
    await browser.navigate(new URL('../../../../dist/index.html', import.meta.url).href);
    assert.equal(await browser.evaluate('typeof window.__hospital'), 'undefined');
    await browser.evaluate(`(${installReviewMapProbe})([-3.1,-2.75,70.4,49.9]);document.getElementById('enter').click()`);
    const offline = [];
    for (const [floor, name] of [[1, '急救大厅'], [1, '探视门厅'], [3, 'EICU'], [1, '急救大厅'], [1, '探视门厅']]) {
      const expected = catalogue[floor - 1].find(view => view.name === name);
      const pose = await browser.evaluate(`(async()=>{
        document.getElementById('openGuide').click();document.querySelectorAll('#guideTabs button')[${floor - 1}].click();
        const button=[...document.querySelectorAll('#viewList button')].find(o=>o.querySelector('strong')?.textContent===${JSON.stringify(name)});
        if(!button)throw Error('离线地图缺少目标');button.closest('details').open=true;button.click();
        return new Promise((resolve,reject)=>{const end=performance.now()+30000;function tick(){const p=window.__auditMapPose;
          if(p&&Math.hypot(p.x-${expected.x},p.z-${expected.z})<.02&&!document.querySelector('[aria-busy="true"]')&&!document.getElementById('guide').open)return resolve(p);
          if(performance.now()>end)return reject(Error('离线跳转未就绪'));requestAnimationFrame(tick);
        }tick();});
      })()`);
      offline.push({ floor, name, pose });
      if (offline.length === 1) await capture('offline-emergency');
      if (offline.length === 5) await capture('offline-inpatient');
    }
    assert.equal(await browser.evaluate('navigator.onLine'), false);
    assert.deepEqual(browser.errors, []);
    results.push({ mobile, browser: browser.version.product, geometry, streaming, offline, images, errors: browser.errors });
  } finally { await browser.close(); }
}
const html = fs.readFileSync(new URL('../../../../dist/index.html', import.meta.url));
const result = { sha256: createHash('sha256').update(html).digest('hex'), bytes: html.length, results };
const file = path.join(output, 'validation.json');
fs.writeFileSync(file, JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify({ file, sha256: result.sha256, runs: results.map(run => ({ mobile: run.mobile,
  guide: run.geometry.guideCounter, triage: run.geometry.triage,
  guideHeader: run.geometry.guideHeader, triageHeader: run.geometry.triageHeader,
  disposed: run.streaming.disposed, reloaded: run.streaming.reloaded, offlineVisits: run.offline.length, errors: run.errors })) }, null, 2));

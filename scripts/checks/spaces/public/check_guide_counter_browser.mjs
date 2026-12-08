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
      const end=performance.now()+12000;function tick(){
        if(!document.querySelector('[aria-busy="true"]')&&document.getElementById('streamStatus').hidden)
          return requestAnimationFrame(()=>requestAnimationFrame(resolve));
        if(performance.now()>end)return reject(Error('场景未就绪'));requestAnimationFrame(tick);
      }tick();})`);
    const { data } = await browser.command('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
    const file = `${mode}-${name}.jpg`;
    fs.writeFileSync(path.join(browser.output, file), Buffer.from(data, 'base64')); images.push(file);
  };
  try {
    await browser.navigate(new URL('?scene=full', origin).href);
    const geometry = await browser.evaluate(`(async()=>{
      const h=window.__hospital,T=await import('/node_modules/three/build/three.module.js');
      const {checkGuideCounter,checkGuideHeader}=await import('/scripts/checks/spaces/public/check_reception_furniture.mjs');
      const {checkCriticalHeadPanels}=await import('/scripts/checks/spaces/critical-care/check_critical_care.mjs');
      return {counter:checkGuideCounter(h,T),header:checkGuideHeader(h,T),critical:checkCriticalHeadPanels(h,T)};
    })()`);
    await browser.navigate(origin);
    const catalogue = await browser.evaluate('window.__hospital.built.map(b=>b.floor.views)');
    for (const [name, pose] of Object.entries({
      wheelchair: [1, 46.5, 24.9, 47.9, 24.62, 0, -.28],
      counter: [1, 43.55, 19.20, 46.65, 19.20, 0, .045],
      corner: [1, 46.8, 22.80, 47.35, 21.35, 0, -.25],
      staff: [1, 48.6, 19.1, 46.8, 19.0, 0, -.22],
      resuscitation: [1, 19.75, 19.40, 21.10, 21.05, 0, -.20],
      eicu: [3, 1.40, 28.95, -.53, 27.55, 9, -.18],
    })) { assert(await go(pose)); await capture(name); }
    assert(await go([1, 44.3, 19.5, 46.7, 19.2, 0, .08]));
    const streaming = await browser.evaluate(`(async()=>{
      const h=window.__hospital,T=await import('/node_modules/three/build/three.module.js');
      const {checkGuideCounter,checkGuideHeader}=await import('/scripts/checks/spaces/public/check_reception_furniture.mjs');
      const counter=checkGuideCounter(h,T),header=checkGuideHeader(h,T);
      h.scene.updateMatrixWorld(true);let wheelchair;
      h.built[0].group.traverse(o=>{if(o.name==='轮椅'&&Math.abs(o.position.x-47.9)<.01)wheelchair=o;});
      if(!wheelchair)throw Error('住院轮椅未加载');
      const n=wheelchair.getWorldDirection(new T.Vector3()),p=wheelchair.getWorldPosition(new T.Vector3());
      if(n.x>-.999)throw Error('轮椅仍朝向墙面');
      for(const t of [.65,.80,1])if(!h.built[0].collision.clear(p.x+n.x*t,p.z+n.z*t,.235,false))throw Error('轮椅前方受阻');
      await h.go(3,62.1,16.65,64,16.8,9);
      const disposed=!h.built[0].group.getObjectByName('导医 · 圆角高低工作台')&&!h.built[0].group.getObjectByName('导医 · 双面吊牌');
      if(!disposed)throw Error('离开楼层后导医台未释放');
      await h.go(1,44.3,19.5,46.7,19.2,0,.08);
      checkGuideCounter(h,T);checkGuideHeader(h,T);
      return {counter,header,wheelchairDirection:n.toArray(),wheelchairClearance:3,disposed,reloaded:true};
    })()`);
    await browser.command('Network.enable');
    await browser.command('Network.emulateNetworkConditions', { offline: true, latency: 0,
      downloadThroughput: 0, uploadThroughput: 0 });
    await browser.navigate(new URL('../../../../dist/index.html', import.meta.url).href);
    assert.equal(await browser.evaluate('typeof window.__hospital'), 'undefined');
    await browser.evaluate(`(${installReviewMapProbe})([-3.1,-2.75,70.4,49.9]);document.getElementById('enter').click()`);
    const offline = [];
    for (const [floor, name] of [[1, '探视门厅'], [1, '抢救室'], [3, 'EICU'], [1, '探视门厅']]) {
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
      if (offline.length === 4) await capture('offline-lobby');
    }
    assert.equal(await browser.evaluate('navigator.onLine'), false);
    assert.deepEqual(browser.errors, []);
    results.push({ mobile, browser: browser.version.product, geometry, streaming, offline, images, errors: browser.errors });
  } finally { await browser.close(); }
}
const html = fs.readFileSync(new URL('../../../../dist/index.html', import.meta.url));
const file = path.join(output, 'validation.json');
const result = { sha256: createHash('sha256').update(html).digest('hex'), bytes: html.length, results };
fs.writeFileSync(file, JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify({ file, sha256: result.sha256,
  runs: results.map(({ mobile, geometry, streaming, offline, errors }) =>
    ({ mobile, geometry, disposed: streaming.disposed, reloaded: streaming.reloaded, offlineVisits: offline.length, errors })) }, null, 2));

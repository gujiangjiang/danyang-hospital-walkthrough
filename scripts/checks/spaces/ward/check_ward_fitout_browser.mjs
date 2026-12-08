import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { browserSession } from '../../shared/browser-session.mjs';
import { installReviewMapProbe } from '../../shared/review-viewpoints.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const part = process.env.FITOUT_CHECK || 'all';
const results = [];
const views = [
  ['whole-wall', [3, 27.6, 20.0, 24.12, 19.9, 9, -.10]],
  ['opposite-wall', [3, 27.6, 20.0, 31.11, 20.0, 9, -.10]],
  ['east-storage', [3, 61.8, 6.4, 58.5, 7.8, 9, -.16]],
  ['storage-318', [3, 24.60, 23.20, 26.50, 24.15, 9, -.10]],
  ['bath-upper', [3, 61.30, 9.35, 60.15, 8.56, 9, -.10]],
  ['bath-middle', [3, 57.85, 9.14, 56.95, 8.55, 9, -.55]],
  ['bath-lower', [3, 55.90, 13.40, 54.76, 13.56, 9, -.50]],
  ['north-basin', [3, 44.4, -.1, 45.48, -.47, 9, -.28]],
  ['south-basin', [3, 28.85, 23.55, 27.69, 23.865, 9, -.28]],
  ['north-bedside', [3, 18.47, 3.39, 17.27, 1.90, 9, -.24]],
  ['east-headboards', [3, 63.50, 8.80, 66.25, 9.57, 9, -.30]],
  ['north-balcony', [3, 57.45, 14.06, 58.00, 15.60, 9, -.12]],
  ['south-balcony', [3, 53.35, 17.47, 54.36, 19.20, 9, -.12]],
];
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  try {
    const result = {};
    if (part !== 'experience') {
      await browser.navigate(new URL('?scene=full', origin).href);
      Object.assign(result, await browser.evaluate(`(async()=>{
      const checks=await import('/scripts/checks/spaces/ward/check_ward_fitout.mjs'),h=window.__hospital;
      const part=${JSON.stringify(part)},result={};
      if(part==='storage'||part==='all')result.storage=await checks.checkWardStorage(h);
      if(part!=='storage'&&part!=='support-signs')result.bathrooms=await checks.checkWardBathrooms(h);
      if(part==='support-signs'||part==='all')result.supportSigns=await checks.checkWardSupportSigns(h);
      if(part==='glazing'||part==='all')result.anteGlazing=await checks.checkWardAnteGlazing(h);
      if(part==='all'){
        const old=await import('/scripts/checks/spaces/ward/check_ward_systems.mjs');
        result.headwalls=await old.checkWardHeadwalls(h);result.screens=await old.checkWardScreens(h);
        result.toilets=await checks.checkSeatedToilets(h);result.balconies=await checks.checkWardBalconies(h);
      }return result;
      })()`));
    }
    if (part === 'travel' || part === 'all' || part === 'experience') {
      await browser.navigate(origin);
      if (part !== 'experience') result.travel = await browser.evaluate(`(async()=>{const {checkWardBathroomTravel}=await import('/scripts/checks/spaces/ward/check_ward_fitout.mjs');return checkWardBathroomTravel(window.__hospital)})()`);
      if (part === 'all') result.rooms = await browser.evaluate(`(async()=>{const {checkWardRoomStreaming}=await import('/scripts/checks/spaces/ward/check_ward_fitout.mjs');return checkWardRoomStreaming(window.__hospital)})()`);
    }
    if (part === 'all' || part === 'experience') {
      result.images = [];
      const capture = async name => {
        await browser.evaluate(`new Promise((resolve,reject)=>{const end=performance.now()+20000;function tick(){
          if(!document.querySelector('[aria-busy="true"]')&&document.getElementById('streamStatus').hidden)return requestAnimationFrame(resolve);
          if(performance.now()>end)return reject(Error('截图前场景尚未就绪'));requestAnimationFrame(tick);}tick();})`);
        const { data } = await browser.command('Page.captureScreenshot', { format: 'jpeg', quality: 86 });
        const file = path.join(browser.output, `fitout-${mobile ? 'touch' : 'desktop'}-${name}.jpg`);
        fs.writeFileSync(file, Buffer.from(data, 'base64')); result.images.push(file);
      };
      for (const [name, pose] of views) { assert(await browser.evaluate(`window.__hospital.go(...${JSON.stringify(pose)})`)); await capture(name); }
      result.streaming = await browser.evaluate(`(async()=>{
        const h=window.__hospital;await h.go(3,61.8,6.4,58.5,7.8,9,-.16);
        const list=()=>{const entries=[];h.built[2].group.traverseVisible(o=>{
          if(o.userData.wardStorage?.room==='308'||o.userData.wardBathroom?.id==='east-middle')entries.push(o);
        });return entries;};
        const before=list(),ids=before.map(o=>o.uuid);if(before.length!==7)throw Error('东侧柜列及卫生间没有完整加载');
        await h.go(2,4.9,36.2,1.9,38.4,4.5,-.12);
        if(list().length)throw Error('跨层后柜列或卫生间没有卸载');
        await h.go(3,61.8,6.4,58.5,7.8,9,-.16);const after=list();
        if(after.length!==before.length||after.some(o=>ids.includes(o.uuid)))throw Error('返回后柜列或卫生间没有完整重建');
        if(h.stream.failures.size)throw Error('病区装修流式加载失败');
        return {before:before.length,after:after.length,unloaded:true,regenerated:true};
      })()`);
      const catalogue = await browser.evaluate('window.__hospital.built.map(b=>b.floor.views)');
      await browser.command('Network.enable');
      await browser.command('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
      await browser.navigate(new URL('../../../../dist/index.html', import.meta.url).href);
      assert.equal(await browser.evaluate('typeof window.__hospital'), 'undefined');
      await browser.evaluate(`(${installReviewMapProbe})([-3.1,-2.75,70.4,49.9]);document.getElementById('enter').click();`);
      result.offline = [];
      for (const [floor, name] of [[3, '急诊病房 · 五人间'], [3, '急诊病房 · 五人间储物区'],
        [3, '急诊病房 · 东端二人间'], [3, '急诊病房 · 东端四人间'], [3, '病房卫生间 · 东端上侧'],
        [3, '病房卫生间 · 东端中部'], [3, '病房卫生间 · 东端下侧'], [2, '恢复区'], [3, '病房卫生间 · 东端中部']]) {
        const expected = catalogue[floor - 1].find(v => v.name === name);
        const pose = await browser.evaluate(`(async()=>{
          document.getElementById('openGuide').click();document.querySelectorAll('#guideTabs button')[${floor - 1}].click();
          const button=[...document.querySelectorAll('#viewList button')].find(b=>b.querySelector('strong')?.textContent===${JSON.stringify(name)});
          if(!button)throw Error('离线地图缺少病房装修观察点');button.closest('details').open=true;button.click();
          return new Promise((resolve,reject)=>{const end=performance.now()+30000;function tick(){const p=window.__auditMapPose;
            if(p&&Math.hypot(p.x-${expected.x},p.z-${expected.z})<.02&&!document.querySelector('[aria-busy="true"]')&&!document.getElementById('guide').open)return resolve(p);
            if(performance.now()>end)return reject(Error('离线装修观察点未就绪：'+${JSON.stringify(name)}));requestAnimationFrame(tick);}tick();});
        })()`);
        result.offline.push({ floor, name, pose });
        if (name === '急诊病房 · 五人间储物区') await capture('offline-storage');
        if (name === '病房卫生间 · 东端中部') await capture('offline-bathroom');
      }
      assert.equal(await browser.evaluate('navigator.onLine'), false);
    }
    assert.deepEqual(browser.errors, []);
    results.push({ mobile, ...result, errors: browser.errors });
  } finally { await browser.close(); }
}
const output = process.env.TEST_ARTIFACTS || path.join(os.tmpdir(), 'opencode');
const sha256 = createHash('sha256').update(fs.readFileSync(new URL('../../../../dist/index.html', import.meta.url))).digest('hex');
const file = path.join(output, `ward-fitout-${part}.json`);
fs.writeFileSync(file, JSON.stringify({ sha256, results }, null, 2) + '\n');
console.log(JSON.stringify({ file, sha256, results: results.map(({offline, images, ...r})=>({...r,
  ...(offline ? { offlineVisits: offline.length } : {}), ...(images ? { images: images.length } : {}) })) }, null, 2));

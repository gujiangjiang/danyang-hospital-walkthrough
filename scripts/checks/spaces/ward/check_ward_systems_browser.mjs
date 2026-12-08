import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { browserSession } from '../../shared/browser-session.mjs';
import { installReviewMapProbe } from '../../shared/review-viewpoints.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const part = process.env.WARD_CHECK || 'all';
const results = [];
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  const mode = mobile ? 'touch' : 'desktop', images = [];
  const capture = async name => {
    await browser.evaluate(`new Promise((resolve,reject)=>{const end=performance.now()+20000;function tick(){
      if(!document.querySelector('[aria-busy="true"]')&&document.getElementById('streamStatus').hidden)return requestAnimationFrame(resolve);
      if(performance.now()>end)return reject(Error('截图前场景尚未就绪'));requestAnimationFrame(tick);}tick();})`);
    const { data } = await browser.command('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
    const file = path.join(browser.output, `ward-${mode}-${name}.jpg`);
    fs.writeFileSync(file, Buffer.from(data, 'base64')); images.push(file);
  };
  try {
    const checks = {};
    if (part !== 'experience') {
      await browser.navigate(new URL('?scene=full', origin).href);
      Object.assign(checks, await browser.evaluate(`(async()=>{
        const {checkWardHeadwalls,checkWardScreens}=await import('/scripts/checks/spaces/ward/check_ward_systems.mjs');
        return { ...(${JSON.stringify(part)}!=='screens'?{headwalls:await checkWardHeadwalls(window.__hospital)}:{}),
          ...(${JSON.stringify(part)}!=='headwalls'?{screens:await checkWardScreens(window.__hospital)}:{}) };
      })()`));
    }
    if (part === 'all' || part === 'experience') {
      await browser.navigate(origin);
      Object.assign(checks, await browser.evaluate(`(async()=>{
        const {checkWardStreaming,checkWardDoorTravel}=await import('/scripts/checks/spaces/ward/check_ward_systems.mjs');
        const h=window.__hospital;
        return {streaming:await checkWardStreaming(h),travel:await checkWardDoorTravel(h)};
      })()`));
      for (const [name, pose] of [
        ['corridor', [3, 29.4, 15.6, 23.2, 15.6, 9, .08]],
        ['north-west', [3, 29.4, 6.9, 25.4, 6.9, 9, .10]],
        ['north-east', [3, 41.4, 6.9, 45.1, 6.9, 9, .10]],
        ['entrance', [3, 26.518, 15.38, 26.518, 16.71, 9, -.04]],
        ['door-sign', [3, 27.0, 14.9, 27.3, 16.7, 9, .12]],
        ['bedside', [3, 27.6, 20.0, 24.12, 19.9, 9, -.10]],
        ['bedside-opposite', [3, 27.6, 20.0, 31.1, 20.0, 9, -.10]],
        ['sill', [3, 62.8, 8.7, 65.89, 8.7, 9, -.18]],
        ['eicu', [3, 2.4, 24.74, -1.65, 24.74, 9, -.16]],
        ['recovery', [2, 4.9, 36.2, 1.9, 38.4, 4.5, -.12]],
      ]) {
        assert(await browser.evaluate(`window.__hospital.go(...${JSON.stringify(pose)})`)); await capture(name);
      }
      const catalogue = await browser.evaluate('window.__hospital.built.map(b=>b.floor.views)');
      await browser.command('Page.addScriptToEvaluateOnNewDocument', { source: `
        window.__wardPaints={dates:[],rooms:[],beds:[]};
        const paint=CanvasRenderingContext2D.prototype.fillText;
        CanvasRenderingContext2D.prototype.fillText=function(text,...args){
          if(typeof text==='string'){
            if(/^\\d{4}年\\d{2}月\\d{2}日/.test(text))window.__wardPaints.dates.push(text);
            if(/^3\\d\\d房 /.test(text))window.__wardPaints.rooms.push(text);
            if(/^3\\d\\d房 · \\d\\d床$/.test(text))window.__wardPaints.beds.push(text);
          }return paint.call(this,text,...args);
        };` });
      await browser.command('Network.enable');
      await browser.command('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
      await browser.navigate(new URL('../../../../dist/index.html', import.meta.url).href);
      assert.equal(await browser.evaluate('typeof window.__hospital'), 'undefined');
      await browser.evaluate(`(${installReviewMapProbe})([-3.1,-2.75,70.4,49.9]);document.getElementById('enter').click();`);
      const offline = [];
      for (const [floor, name] of [[3, '急诊病房走廊'], [3, '急诊留观 · 东走廊'], [3, '急诊病房 · 五人间'],
        [3, 'EICU'], [2, '恢复区'], [3, '急诊病房 · 五人间']]) {
        const expected = catalogue[floor - 1].find(v => v.name === name);
        const pose = await browser.evaluate(`(async()=>{
          document.getElementById('openGuide').click();document.querySelectorAll('#guideTabs button')[${floor - 1}].click();
          const button=[...document.querySelectorAll('#viewList button')].find(b=>b.querySelector('strong')?.textContent===${JSON.stringify(name)});
          if(!button)throw Error('离线地图缺少病房观察点');button.closest('details').open=true;button.click();
          return new Promise((resolve,reject)=>{const end=performance.now()+30000;function tick(){const p=window.__auditMapPose;
            if(p&&Math.hypot(p.x-${expected.x},p.z-${expected.z})<.02&&!document.querySelector('[aria-busy="true"]')&&!document.getElementById('guide').open)return resolve(p);
            if(performance.now()>end)return reject(Error('离线病房跳转未就绪'));requestAnimationFrame(tick);}tick();});
        })()`);
        offline.push({ floor, name, pose });
        if (name === '急诊留观 · 东走廊') await capture('offline-north-east');
      }
      await capture('offline-bedside');
      const paints = await browser.evaluate(`(()=>{
        const p=window.__wardPaints;return {online:navigator.onLine,dates:p.dates.slice(-3),rooms:[...new Set(p.rooms)],beds:[...new Set(p.beds)]};
      })()`);
      assert.equal(paints.online, false); assert(paints.dates.length > 0);
      assert(paints.rooms.includes('318房 01–05床'));
      for (const number of ['01', '02', '03', '04', '05']) assert(paints.beds.includes('318房 · ' + number + '床'));
      checks.offline = { visits: offline, paints };
    }
    assert.deepEqual(browser.errors, []);
    results.push({ mobile, browser: browser.version.product, ...checks, images, errors: browser.errors });
  } finally { await browser.close(); }
}
const file = path.join(process.env.TEST_ARTIFACTS || path.join(os.tmpdir(), 'opencode'), `ward-${part}-validation.json`);
const sha256 = createHash('sha256').update(fs.readFileSync(new URL('../../../../dist/index.html', import.meta.url))).digest('hex');
fs.writeFileSync(file, JSON.stringify({ sha256, results }, null, 2) + '\n');
console.log(JSON.stringify({ file, sha256, results: results.map(({ images, offline, ...result }) => ({ ...result,
  ...(offline ? {offlineVisits: offline.visits.length, offlineCanvasPaints: offline.paints.beds.length, offlineNetwork: offline.paints.online} : {}), images })) }, null, 2));

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { browserSession } from '../../shared/browser-session.mjs';
import { installReviewMapProbe } from '../../shared/review-viewpoints.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const views = {
  '318-storage-glass': [3, 26.40, 21.25, 26.40, 22.724, 9, .24],
  '318-storage-reverse': [3, 26.40, 23.45, 26.40, 22.724, 9, .26],
  '318-west-row': [3, 27.4, 19.8, 24.2, 19.8, 9, -.18],
  '318-east-row': [3, 27.4, 19.8, 31.1, 19.8, 9, -.18],
  '316-row': [3, 37.9, 19.8, 35.0, 19.8, 9, -.18],
  'connector-north': [3, 22.65, 8.80, 22.65, 11.20, 9, .14],
  'connector-south': [3, 22.65, 13.8, 22.65, 11.20, 9, .14],
  'ward-west-screen': [3, 23.6, 15.6, 26.2, 15.6, 9, .14],
};
const results = [];
let output;
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile }), images = [], mode = mobile ? 'touch' : 'desktop';
  output = browser.output;
  const capture = async name => {
    await browser.evaluate(`new Promise((resolve,reject)=>{const end=performance.now()+20000;function tick(){
      if(!document.querySelector('[aria-busy="true"]')&&document.getElementById('streamStatus').hidden)
        return requestAnimationFrame(()=>requestAnimationFrame(resolve));
      if(performance.now()>end)return reject(Error('场景未就绪'));requestAnimationFrame(tick);}tick();})`);
    const { data } = await browser.command('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
    const file = `${mode}-${name}.jpg`; fs.writeFileSync(path.join(output, file), Buffer.from(data, 'base64')); images.push(file);
  };
  try {
    await browser.navigate(new URL('?scene=full', origin).href);
    const geometry = await browser.evaluate(`(async()=>{
      const h=window.__hospital,c=await import('/scripts/checks/spaces/ward/check_ward_fitout.mjs'),s=await import('/scripts/checks/spaces/ward/check_ward_systems.mjs');
      return {glassAudit:await c.checkGlazedDoorAudit(h),glazing:await c.checkWardAnteGlazing(h),
        storage:await c.checkWardStorage(h),screens:await s.checkWardScreens(h),headwalls:await s.checkWardHeadwalls(h)};
    })()`);
    await browser.navigate(origin);
    const rooms = await browser.evaluate(`(async()=>{const {checkWardRoomStreaming}=await import('/scripts/checks/spaces/ward/check_ward_fitout.mjs');
      return checkWardRoomStreaming(window.__hospital)})()`);
    for (const [name, pose] of Object.entries(views)) {
      assert(await browser.evaluate(`window.__hospital.go(...${JSON.stringify(pose)})`)); await capture(name);
    }
    const streaming = await browser.evaluate(`(async()=>{
      const h=window.__hospital;
      const inventory=()=>{const out={beds:[],cabinets:[],screens:[]};h.built[2].group.traverse(o=>{
        if(o.userData.patientBed?.room==='318')out.beds.push(o.uuid);
        if(o.userData.bedsideCabinet?.room==='318')out.cabinets.push(o.uuid);
        if(o.userData.wardCorridorDisplay)out.screens.push(o.uuid);
      });return out;};
      await h.go(3,27.4,19.8,24.2,19.8,9,-.18);const before=inventory();
      if(before.beds.length!==5||before.cabinets.length!==5)throw Error('318床柜未完整加载');
      await h.go(1,17.157,43,17.157,37.70,0);const away=inventory();
      if(Object.values(away).some(items=>items.length))throw Error('跨层后病区物品未释放');
      await h.go(3,27.4,19.8,24.2,19.8,9,-.18);const after=inventory();
      if(after.beds.length!==5||after.cabinets.length!==5||after.cabinets.some(id=>before.cabinets.includes(id)))throw Error('318床柜未重新生成');
      await h.go(3,22.65,8.80,22.65,11.20,9,.14);
      if(!h.built[2].group.getObjectsByProperty('name','病房走廊 · 双面吊装信息屏')
        .some(o=>o.userData.wardCorridorDisplay.id==='staff-connector'))throw Error('纵走廊新屏未重建');
      if(h.stream.failures.size)throw Error('病区按需加载失败');
      return {unloaded:true,regenerated:true,beds:after.beds.length,cabinets:after.cabinets.length,connectorReloaded:true};
    })()`);
    const catalogue = await browser.evaluate('window.__hospital.built.map(b=>b.floor.views)');
    await browser.command('Network.enable');
    await browser.command('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
    await browser.navigate(new URL('../../../../dist/index.html', import.meta.url).href);
    assert.equal(await browser.evaluate('typeof window.__hospital'), 'undefined');
    await browser.evaluate(`(${installReviewMapProbe})([-3.1,-2.75,70.4,49.9]);document.getElementById('enter').click()`);
    const offline = [];
    for (const [floor, name] of [[3, '急诊病房 · 五人间'], [3, '急诊病房 · 五人间储物区'],
      [3, '急诊病房 · 医护走廊'], [1, '急救大厅'], [3, '急诊病房 · 五人间'], [3, '急诊病房 · 医护走廊']]) {
      const expected = catalogue[floor - 1].find(v => v.name === name);
      const pose = await browser.evaluate(`(async()=>{
        document.getElementById('openGuide').click();document.querySelectorAll('#guideTabs button')[${floor - 1}].click();
        const button=[...document.querySelectorAll('#viewList button')].find(b=>b.querySelector('strong')?.textContent===${JSON.stringify(name)});
        if(!button)throw Error('离线地图缺少目标');button.closest('details').open=true;button.click();
        return new Promise((resolve,reject)=>{const end=performance.now()+30000;function tick(){const p=window.__auditMapPose;
          if(p&&Math.hypot(p.x-${expected.x},p.z-${expected.z})<.02&&!document.querySelector('[aria-busy="true"]')&&!document.getElementById('guide').open)return resolve(p);
          if(performance.now()>end)return reject(Error('离线目标未就绪'));requestAnimationFrame(tick);}tick();});
      })()`);
      offline.push({ floor, name, pose });
      if (offline.length === 1) await capture('offline-318');
      if (offline.length === 6) await capture('offline-connector');
    }
    assert.equal(await browser.evaluate('navigator.onLine'), false); assert.deepEqual(browser.errors, []);
    results.push({ mobile, browser: browser.version.product, geometry, rooms, streaming, offline, images, errors: browser.errors });
  } finally { await browser.close(); }
}
const html = fs.readFileSync(new URL('../../../../dist/index.html', import.meta.url));
const result = { sha256: createHash('sha256').update(html).digest('hex'), bytes: html.length, results };
const file = path.join(output, 'validation.json'); fs.writeFileSync(file, JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify({ file, sha256: result.sha256, runs: results.map(r => ({ mobile: r.mobile,
  glassAudit: r.geometry.glassAudit, glazing: r.geometry.glazing, bedside: r.geometry.storage.bedside,
  cabinetRows: r.geometry.storage.cabinetRows.length, corridorScreens: r.geometry.screens.corridor,
  rooms: r.rooms.length, streaming: r.streaming, offlineVisits: r.offline.length, errors: r.errors })) }, null, 2));

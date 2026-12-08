import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { browserSession } from '../../shared/browser-session.mjs';
import { installReviewMapProbe } from '../../shared/review-viewpoints.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const results = [];
const routes = [
  [[18.85, 6.85], [18.85, 4.5], [18.85, -.294]],
  [[22.55, 1.4605], [25.24, 1.4605]],
  [[24.7, 4.60], [23.15, 4.60], [21.4, 4.60], [21.4, 6.80]],
  [[47, 6.80], [47, 4.0]],
];

for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  const mode = mobile ? 'touch' : 'desktop';
  const images = [];
  const go = pose => browser.evaluate(`window.__hospital.go(...${JSON.stringify(pose)})`);
  const capture = async name => {
    await browser.evaluate(`new Promise((resolve,reject)=>{
      const end=performance.now()+10000;function tick(){
        if(!document.querySelector('[aria-busy="true"]')&&document.getElementById('streamStatus').hidden)return requestAnimationFrame(resolve);
        if(performance.now()>end)return reject(Error('截图前场景未就绪'));requestAnimationFrame(tick);
      }tick();
    })`);
    const { data } = await browser.command('Page.captureScreenshot', { format: 'jpeg', quality: 83 });
    const file = path.join(browser.output, `${mode}-${name}.jpg`);
    fs.writeFileSync(file, Buffer.from(data, 'base64')); images.push(file);
  };
  try {
    await browser.navigate(origin);
    const catalogue = await browser.evaluate('window.__hospital.built.map(b => b.floor.views)');
    assert(await go([2, 18.13, 4.55, 20.05, 1.39, 4.5, -.035]));
    const sampling = await browser.evaluate(`(async()=>{
      const h=window.__hospital,T=await import('/node_modules/three/build/three.module.js'),b=h.built[1];
      h.scene.updateMatrixWorld(true);
      let rays=0;
      for(const z of [-.294,1.8425,3.2675]) for(const dz of [-.065,0,.065]) for(const y of [1.02,1.28,1.62,2.18]) {
        const hits=new T.Raycaster(new T.Vector3(19.501,4.5+y,z+dz),new T.Vector3(1,0,0),0,1.43).intersectObject(b.group,true);
        const glass=new Set(hits.filter(hit=>hit.object.userData.architecturalGlass?.kind==='sampling').map(hit=>hit.object));
        if(hits.some(hit=>!hit.object.material.transparent)||glass.size!==(y<1.36?0:1))throw Error('采样窗口不贯通或玻璃重复');
        if(b.collision.clear(20.051,z,.235,false))throw Error('窗口缺少人物碰撞');
        rays++;
      }
      const names=[];b.group.traverseVisible(o=>{
        if(o.userData.waitingBenchRow&&o.name.startsWith('采样大厅'))names.push(o.userData.waitingBenchRow.seats);
        if(o.userData.selfKiosk?.area==='采样大厅')names.push('kiosk');
      });
      if(names.filter(v=>v===6).length!==1||!names.includes('kiosk'))throw Error('采样大厅缺少完整候诊或取号机');
      return {rays,seats:6,kiosks:1};
    })()`);
    await capture('sampling');
    assert(await go([2, 22.64, 3.34, 20.14, 1.58, 4.5, -.10]));
    await capture('sampling-workroom');
    assert(await go([2, 23.05, 4.35, 23.0, 5.357, 4.5, -.57]));
    const support = await browser.evaluate(`(() => {
      const root=window.__hospital.built[1].detailRoot, names=[];
      root.traverseVisible(o=>{if(['暂存间 · 带门暂存柜','检验科 · 配套间洗手池','检验科 · 灭菌器及落地台柜'].includes(o.name))names.push(o.name);});
      if(names.length!==3)throw Error('暂存和灭菌配套未加载');return names;
    })()`);
    await capture('utility');
    const fridges = new Set();
    for (const pose of [[2, 26.05, 3.94, 24.4, 1.95, 4.5, -.07], [2, 46.99, 3.95, 49.99, 5.273, 4.5, -.03]]) {
      assert(await go(pose));
      const inventory = await browser.evaluate(`(async()=>{
        const h=window.__hospital,b=h.built[1],T=await import('/node_modules/three/build/three.module.js'),found=[];
        b.group.traverseVisible(o=>{if(!o.userData.laboratoryFridge)return;
          const p=o.getWorldPosition(new T.Vector3()),n=o.getWorldDirection(new T.Vector3());
          if(!b.collision.clear(p.x+n.x*.80,p.z+n.z*.80,.235,false))throw Error('冷藏柜正面无法站立：'+o.name);
          found.push(o.name);
        });return found;
      })()`);
      for (const name of inventory) fridges.add(name);
    }
    assert.equal(fridges.size, 16);
    await capture('lab-cold-storage');

    const travel = await browser.evaluate(`(async()=>{
      const h=window.__hospital;let steps=0,crossings=0;
      try {for(const mode of ['manual','auto'])for(const route of ${JSON.stringify(routes)}) {
        if(!await h.go(2,...route[0],...route[1],4.5))throw Error('路线起点未就绪');
        const b=h.built[1],p=h.player.position,doors=b.doors.filter(d=>d.z<6&&d.x>20&&d.x<48);
        for(const d of doors){d.hold=0;d.update(10,null,'manual');}
        for(const target of [...route.slice(1),...route.slice(0,-1).reverse()]) {
          h.player.keys.add('KeyW');h.player.keyDeadline=Infinity;
          const max=Math.ceil(Math.hypot(p.x-target[0],p.z-target[1])/.025)+180;
          for(let i=0;i<max;i++) {
            const left=Math.hypot(p.x-target[0],p.z-target[1]);if(left<.0001)break;
            const dt=Math.min(.025,left)/1.72;h.player.yaw=Math.atan2(p.x-target[0],p.z-target[1]);
            for(const d of doors){if(mode==='manual'&&Math.hypot(p.x-d.x,p.z-d.z)<d.range)d.activate();d.update(dt,p,mode);}
            h.player.speed=1.72;h.player.update(dt,b.collision,false);steps++;
          }
          if(Math.hypot(p.x-target[0],p.z-target[1])>.001)throw Error('检验路线受阻：'+[mode,...target]);
          crossings++;
        }
        h.player.resetInput();
      }} finally {h.player.resetInput();}
      return {modes:2,routes:4,crossings,steps};
    })()`);
    assert(await go([1, 43.7, 27.6, 46.7, 18.8, 0, .018]));
    const lobby = await browser.evaluate(`(() => {
      const b=window.__hospital.built[0];let seats=0,kiosks=0,sleeves=0;
      b.group.traverseVisible(o=>{
        if(o.name.startsWith('探视门厅')&&o.userData.waitingBenchRow)seats+=o.userData.waitingBenchRow.seats;
        if(o.userData.selfKiosk?.area==='住院部门厅')kiosks++;
        if(o.name.endsWith('整体圆角包柱'))sleeves++;
      });return {seats,kiosks,sleeves};
    })()`);
    assert.deepEqual(lobby, { seats: 24, kiosks: 5, sleeves: 2 });
    await capture('inpatient');
    assert(await go([1, 47.33, 4.18, 48.50, 5.25, 0, .06]));
    const wardrobe = await browser.evaluate(`(async()=>{
      const T=await import('/node_modules/three/build/three.module.js'),o=window.__hospital.built[0].group.getObjectByName('首席值班室（西） · 实墙衣柜');
      const box=new T.Box3().setFromObject(o);return {height:box.max.y-box.min.y,gap:3.18-box.max.y};
    })()`);
    assert(Math.abs(wardrobe.height - 2.20) < .002 && wardrobe.gap > .9);
    await capture('wardrobe');
    assert(await go([1, 14.05, 40.08, 11.17, 42.26, 0, -.14]));
    const emergency = await browser.evaluate(`(async()=>{
      const T=await import('/node_modules/three/build/three.module.js'),rows=[];
      window.__hospital.built[0].group.traverseVisible(o=>{
        if(o.userData.waitingBenchRow?.units===2&&Math.abs(o.position.x-11.17)<.01){
          const box=new T.Box3().setFromObject(o);if(box.max.z>43.68)throw Error('座背穿过南墙');rows.push(o.position.z);
        }
      });return rows.sort((a,b)=>a-b);
    })()`);
    assert.deepEqual(emergency, [40.41, 41.91, 43.41]);
    await capture('emergency-waiting');

    await browser.command('Network.enable');
    await browser.command('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
    await browser.navigate(new URL('../../../../dist/index.html', import.meta.url).href);
    assert.equal(await browser.evaluate('typeof window.__hospital'), 'undefined');
    await browser.evaluate(`(${installReviewMapProbe})([-3.1,-2.75,70.4,49.9]);document.getElementById('enter').click()`);
    const offline = [];
    for (const [floor, name] of [[2, '采样大厅'], [2, '采样工作区'], [2, '急诊检验'], [1, '探视门厅'],
      [1, '急诊候诊区'], [1, '首席值班室（西）'], [3, 'EICU值班室'], [2, '采样大厅']]) {
      const expected = catalogue[floor - 1].find(view => view.name === name);
      const pose = await browser.evaluate(`(async()=>{
        document.getElementById('openGuide').click();document.querySelectorAll('#guideTabs button')[${floor - 1}].click();
        const button=[...document.querySelectorAll('#viewList button')].find(o=>o.querySelector('strong')?.textContent===${JSON.stringify(name)});
        if(!button)throw Error('离线地图缺少：'+${JSON.stringify(name)});button.closest('details').open=true;button.click();
        return new Promise((resolve,reject)=>{const end=performance.now()+30000;function tick(){const p=window.__auditMapPose;
          if(p&&Math.hypot(p.x-${expected.x},p.z-${expected.z})<.02&&!document.querySelector('[aria-busy="true"]')&&!document.getElementById('guide').open)return resolve(p);
          if(performance.now()>end)return reject(Error('离线跳转超时'));requestAnimationFrame(tick);}tick();});
      })()`);
      offline.push({ floor, name, pose });
      if (['采样大厅', '探视门厅', '首席值班室（西）'].includes(name) && offline.length < 8) await capture('offline-' + offline.length);
    }
    assert.equal(await browser.evaluate('navigator.onLine'), false);
    assert.deepEqual(browser.errors, []);
    results.push({ mobile, browser: browser.version.product, sampling, support, fridges: fridges.size, travel,
      lobby, wardrobe, emergency, offline, images, errors: browser.errors });
  } finally { await browser.close(); }
}
const file = path.join(path.dirname(results[0].images[0]), 'lab-lobby-validation.json');
const sha256 = createHash('sha256').update(fs.readFileSync(new URL('../../../../dist/index.html', import.meta.url))).digest('hex');
fs.writeFileSync(file, JSON.stringify({ sha256, results }, null, 2) + '\n');
console.log(JSON.stringify({ file, sha256, runs: results.map(({ mobile, sampling, fridges, travel, lobby, offline, errors }) =>
  ({ mobile, sampling, fridges, travel, lobby, offlineVisits: offline.length, errors })) }, null, 2));

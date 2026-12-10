import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { browserSession } from '../../shared/browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const emergencyOnly = process.argv.includes('--emergency-only');
const views = {
  south: [1, 42, 51.7, 39, 13, -.35, .66],
  southwest: [1, -21, 52, 25, 18, 3, .60],
  northwest: [1, -26, -25, 15, 9, 14, .42],
  southeast: [1, 77, 74, 39, 20, 0, .62],
  colonnade: [1, -7, 57, 13, 39, -.35, .38],
  'open-roof': [3, 12.5, 41.6, 12.5, 44, 9, .8],
  east: [1, 88, 43, 47, 10, -.35, .62],
  northeast: [1, 92, -29, 40, 7, 9, .50],
  'rear-setbacks': [1, 84, -24, 43, 5, 50, .21],
  'south-slot': [1, 41, 60, 35, 20, 28, .40],
  lightwell: [1, 12.6, 24, 16.46, 21, -.023, 1.1],
};
const results = [];
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  try {
    await browser.navigate(new URL('?scene=full', origin).href);
    const full = await browser.evaluate(`(async()=>{
      const h=window.__hospital,THREE=await import('/node_modules/three/build/three.module.js');
      const geometry=await import('/scripts/checks/shared/scene-geometry.mjs');
      const {checkExteriorJoints,checkUpperFacade}=await import('/scripts/checks/building/exterior/check_facade.mjs');
      const {checkPhotoFacade}=await import('/scripts/checks/building/exterior/check_photo_facade.mjs');
      const {checkColumnCladding}=await import('/scripts/checks/building/surfaces/check_surfaces.mjs');
      if (${emergencyOnly}) return {photo:checkPhotoFacade(h,THREE)};
      const stairs=await fetch('/src/data/config/stairs.json').then(r=>r.json());
      return {photo:checkPhotoFacade(h,THREE),
        joints:checkExteriorJoints(h,THREE,geometry.polygonEdges,geometry.facadeSegments,geometry.inPolygon),
        tower:checkUpperFacade(h,THREE,geometry.polygonEdges),
        columns:checkColumnCladding(h,THREE,geometry.wallContinuity,stairs)};
    })()`);
    const prefix = mobile ? 'photo-mobile' : 'photo-desktop', screenshots = [];
    for (const [name, pose] of Object.entries(views)) {
      if (emergencyOnly && !['southwest', 'colonnade', 'open-roof'].includes(name)) continue;
      await browser.evaluate(`window.__hospital.go(...${JSON.stringify(pose)})`);
      await browser.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
      screenshots.push(await browser.capture(prefix + '-' + name));
    }
    await browser.navigate(origin);
    const streaming = await browser.evaluate(`(async()=>{
      const h=window.__hospital,THREE=await import('/node_modules/three/build/three.module.js');
      const assert=(ok,message)=>{if(!ok)throw new Error(message)};
      const {checkPhotoFacade}=await import('/scripts/checks/building/exterior/check_photo_facade.mjs');
      const remote=checkPhotoFacade(h,THREE);
      const v=h.built[2].floor.views.find(v=>v.name==='EICU办公室');
      await h.go(3,v.x,v.z,v.lookX,v.lookZ);
      const active=checkPhotoFacade(h,THREE);
      const f=h.built[0].floor.views[0];await h.go(1,f.x,f.z,f.lookX,f.lookZ);
      const released=checkPhotoFacade(h,THREE);
      assert(JSON.stringify(remote)===JSON.stringify(active)&&JSON.stringify(remote)===JSON.stringify(released),
        'Facade changed across streaming shells');
      if (${emergencyOnly}) return {remote,active,released};
      h.ui.guide(3);document.getElementById('cadMode').click();
      assert(document.getElementById('cadMode').getAttribute('aria-pressed')==='true','CAD map failed');
      document.getElementById('guide').close();
      const {checkStreamNavigation}=await import('/scripts/checks/runtime/check_stream_navigation.mjs');
      const stairs=await fetch('/src/data/config/stairs.json').then(r=>r.json());
      const navigation=await checkStreamNavigation(h,stairs);
      const car=h.lifts.cars.find(c=>c.id==='DT1');h.ui.elevator(car);
       assert([...document.querySelectorAll('#liftButtons [data-floor]')].filter(b=>+b.dataset.floor>=4&&b.getAttribute('aria-disabled')!=='true').length===13,'Upper transport floor UI locked');
      document.getElementById('lift').close();
      const catalog=h.built.map(b=>b.floor.views.map(v=>v.name));
      await h.go(1,42,51.7,39,13,-.35,.66);
       return {remote,active,released,navigation,cadMap:true,upperTransportFloors:13,catalog};
    })()`);
    if (emergencyOnly) {
      assert.deepEqual(browser.errors, []);
      results.push({ mobile, browser: browser.version.product, full, streaming, screenshots, errors: browser.errors });
      continue;
    }
    const traffic = await browser.evaluate(`(async()=>{
      const THREE=await import('/node_modules/three/build/three.module.js');
      const {checkWardTraffic}=await import('/scripts/checks/spaces/ward/check_ward_traffic.mjs');
      return checkWardTraffic(window.__hospital,THREE);
    })()`);
    await browser.evaluate('window.__hospital.go(1,42,51.7,39,13,-.35,.66)');
    await browser.evaluate(`new Promise(resolve=>{const end=performance.now()+600;function tick(){
      if(performance.now()>=end)return resolve();requestAnimationFrame(tick);}tick();})`);
    screenshots.push(await browser.capture(prefix + '-streaming-south'));
    assert.deepEqual(browser.errors, []);
    await browser.navigate(new URL('../../../../dist/index.html', import.meta.url).href);
    assert.equal(await browser.evaluate('typeof window.__hospital'), 'undefined');
    await browser.evaluate(`document.getElementById('enter').click()`);
    const offline = await browser.evaluate(`(async()=>{
      let views=0;
      for(const [floor,names] of ${JSON.stringify(streaming.catalog)}.entries())for(const name of names){
        document.getElementById('openGuide').click();document.querySelectorAll('#guideTabs button')[floor].click();
        const button=[...document.querySelectorAll('#viewList button')].find(b=>b.querySelector('strong')?.textContent===name);
        if(!button)throw new Error('Missing offline room: '+name);button.click();
        await new Promise((resolve,reject)=>{const end=performance.now()+20000;function check(){
          if(document.getElementById('streamStatus').dataset.state==='failed')return reject(new Error('Offline room load failed: '+name));
          if(!document.getElementById('scene').hasAttribute('aria-busy'))return resolve();
          if(performance.now()>end)return reject(new Error('Offline room load timeout: '+name));
          requestAnimationFrame(check);}check();});
        views++;
      }
      return {views,developmentInterfaceAbsent:typeof window.__hospital==='undefined'};
    })()`);
    assert.equal(offline.views, 56);
    assert.deepEqual(browser.errors, []);
    delete streaming.catalog;
    results.push({ mobile, browser: browser.version.product, full, streaming, traffic, offline, screenshots, errors: browser.errors });
  } finally { await browser.close(); }
}
const file = path.join(process.env.TEST_ARTIFACTS || path.join(os.tmpdir(), 'opencode'),
  emergencyOnly ? 'emergency-colonnade-validation.json' : 'photo-facade-validation.json');
fs.writeFileSync(file, JSON.stringify(results, null, 2));
console.log(JSON.stringify({ file, results }, null, 2));

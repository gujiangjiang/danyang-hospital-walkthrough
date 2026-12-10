import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { browserSession } from '../shared/browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const views = {
  emergency: [1, 17.157, 43.05, 17.157, 38.9, 0, -.46],
  inpatient: [1, 42, 29.6, 42, 26.7, 0, -.49],
  corridor: [1, 7.55, 29.8, 7.55, 26.4, 0, -.6],
  pharmacy: [1, 7.9, 16.7, 7.9, 14.5, 0, -.52],
  imaging: [1, 18.6, 6.85, 22.05, 6.85, 0, -.48],
  'emergency-lift': [2, 9.4, 9.47, 7.5, 9.47, 4.5, -.65],
  infusion: [2, 10.65, 15.58, 14.3, 15.58, 4.5, -.48],
  'adult-infusion': [2, 25.35, 13.9, 25.35, 18.4, 4.5, -.45],
  nebulization: [2, 26.14, 16.25, 26.14, 14.76, 4.5, -.67],
  laboratory: [2, 41.9, 6.85, 46.95, 6.85, 4.5, -.48],
  surgery: [2, 7.5, 21.0, 7.5, 25.2, 4.5, -.54],
  'eicu-entry': [3, 7.6, 11.5, 7.6, 15, 9, -.52],
  'eicu-turn': [3, 7.5, 19.25, 7.5, 22, 9, -.57],
  'ward-clear': [3, 36, 15.2, 30, 15.2, 9, -.5],
};
const results = [];
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  try {
    await browser.navigate(new URL('?scene=full', origin).href);
    const full = await browser.evaluate(`(async()=>{
      const h=window.__hospital,THREE=await import('/node_modules/three/build/three.module.js');
      const {checkFloorGuides,checkFloorGuideRendering}=await import('/scripts/checks/wayfinding/check_routes.mjs');
      return {installed:checkFloorGuides(h,THREE),rendering:checkFloorGuideRendering(h,THREE)};
    })()`);
    const screenshots = [];
    const prefix = 'floor-guides-' + (mobile ? 'mobile' : 'desktop');
    for (const [name, pose] of Object.entries(views)) {
      await browser.evaluate(`window.__hospital.go(...${JSON.stringify(pose)})`);
      await browser.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
      screenshots.push(await browser.capture(prefix + '-' + name));
    }
    // Exercise default lazy loading, departure/rebuild, and full furniture
    // footprints around every sign rather than only the eagerly built scene.
    await browser.navigate(origin);
    const streaming = await browser.evaluate(`(async()=>{
      const h=window.__hospital;
      const inventory=[];
      for(const id of [1,2,3,1,2,3]){
        const pose=({1:${JSON.stringify(views.emergency)},2:${JSON.stringify(views.infusion)},3:${JSON.stringify(views['eicu-entry'])}})[id];
        await h.go(...pose);
        const b=h.built[id-1];
        const guides=[];b.group.traverse(o=>{if(o.userData.floorGuide)guides.push(o.userData.floorGuide)});
        const count=guides.length;
        if(count!==({1:28,2:24,3:6})[id])throw new Error('Streaming floor signage missing on '+id);
        for(const guide of guides){
          await h.go(id,...guide.at,guide.at[0],guide.at[1]-1,b.floor.y,-.6);
          const [a,c,,d]=guide.polygon;
          for(let i=0;i<=12;i++)for(let j=0;j<=18;j++){
            const x=a[0]+(c[0]-a[0])*i/12+(d[0]-a[0])*j/18;
            const z=a[1]+(c[1]-a[1])*i/12+(d[1]-a[1])*j/18;
            if(!b.collision.clear(x,z,.025,false))throw new Error('Streamed furniture covers '+guide.id);
          }
        }
        inventory.push({floor:id,count});
      }
      h.ui.guide(2);document.getElementById('cadMode').click();
      if(document.getElementById('cadMode').getAttribute('aria-pressed')!=='true')throw new Error('CAD map failed');
      document.getElementById('guide').close();
      const car=h.lifts.cars.find(c=>c.id==='DT1');
      if(Array.from({length:13},(_,i)=>i+4).some(f=>!car.canRide(f)))throw new Error('Upper transport floor locked');
      return {inventory,cadMap:true,upperTransportFloors:13};
    })()`);
    await browser.evaluate(`window.__hospital.go(...${JSON.stringify(views.emergency)})`);
    screenshots.push(await browser.capture(prefix + '-streaming-emergency'));
    assert.deepEqual(browser.errors, []);
    results.push({ mobile, browser: browser.version.product, full, streaming, screenshots, errors: browser.errors });
  } finally { await browser.close(); }
}
const file = path.join(process.env.TEST_ARTIFACTS || path.join(os.tmpdir(), 'opencode'), 'floor-guides-validation.json');
fs.writeFileSync(file, JSON.stringify(results, null, 2));
console.log(JSON.stringify({file,results}, null, 2));

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { browserSession } from '../../shared/browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const results = [];
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  try {
    await browser.navigate(new URL('?scene=full', origin).href);
    const full = await browser.evaluate(`(async()=>{
      const h=window.__hospital,THREE=await import('/node_modules/three/build/three.module.js');
      const geometry=await import('/scripts/checks/shared/scene-geometry.mjs'),stairs=await fetch('/src/data/config/stairs.json').then(r=>r.json());
      const {checkStairEndEnclosures}=await import('/scripts/checks/building/stairs/check_stair_end_enclosures.mjs');
      const {checkStairEnclosures}=await import('/scripts/checks/building/stairs/check_stair_enclosures.mjs');
      const {checkLandingEnclosureJoints,checkStairTravel}=await import('/scripts/checks/building/stairs/check_stair_travel.mjs');
      const {checkStairEntries,checkStairEntryRendering}=await import('/scripts/checks/building/stairs/check_stair_entries.mjs');
      const {checkHandrailJoints,checkWallSideRails,checkStairSoffits,checkStairCeilings}=await import('/scripts/checks/building/stairs/check_stair_details.mjs');
      return {ends:checkStairEndEnclosures(h,THREE,stairs),
        enclosure:checkStairEnclosures(h,THREE,stairs,geometry),
        landings:checkLandingEnclosureJoints(h,THREE,stairs),travel:checkStairTravel(h,THREE,stairs),
        entries:checkStairEntries(h,THREE),thresholds:checkStairEntryRendering(h,THREE),
        rails:checkHandrailJoints(h,THREE),wallRails:checkWallSideRails(h,THREE,stairs),
        solids:checkStairSoffits(h,THREE,stairs),ceilings:checkStairCeilings(h,THREE,stairs)};
    })()`);
    await browser.navigate(origin);
    const streamed = await browser.evaluate(`(async()=>{
      const h=window.__hospital,THREE=await import('/node_modules/three/build/three.module.js');
      const stairs=await fetch('/src/data/config/stairs.json').then(r=>r.json());
      const {checkStairEndEnclosures}=await import('/scripts/checks/building/stairs/check_stair_end_enclosures.mjs');
      const {checkStreamNavigation}=await import('/scripts/checks/runtime/check_stream_navigation.mjs');
      await h.go(1,48.45,9.05,52,10.6,0,-.55);
      const ends=checkStairEndEnclosures(h,THREE,stairs);
      return {ends,navigation:await checkStreamNavigation(h,stairs)};
    })()`);
    const prefix = mobile ? 'ends-mobile' : 'ends-desktop', screenshots = [];
    for (const [name, pose] of Object.entries({
      lt1: [1, 48.94566191478555, 9.148885438199985, 52.2, 10.6, 0, -.55],
      lt1B1: [1, 51.5, 8.8, 52.6, 10.9, -2.25, -.65],
      lt2: [1, 11.12, .7, 16.2, 2.4, 0, -.55],
      lt1Top: [3, 48.4, 10.8, 52.3, 10.7, 13.5, -.48],
      lt3Top: [3, 15.2, 31.7, 20.8, 30.4, 13.5, -.48],
      lt3Ceiling: [2, 15.2, 31.7, 20.8, 31.15, 4.5, .66],
      lobbyNorth: [1, 42, 27, 42, 23, 0, .6],
      lobbyEast: [1, 47.5, 27.8, 48.8, 25.5, 0, .6],
      lobbyWest: [1, 36.3, 27.9, 34.4, 26, 0, .72],
      lobbyWindows: [1, 42.6, 25, 41.9, 23.1, 0, .86],
    })) {
      await browser.evaluate(`window.__hospital.go(...${JSON.stringify(pose)})`);
      // A normal floor's closest-point query cannot place an observer on
      // an open stairwell. Keep the streamed area ready, then use the real
      // stair surface at the requested height for these construction views.
      if (name === 'lt1B1' || name.endsWith('Top'))
        await browser.evaluate(`window.__hospital.player.moveTo(...${JSON.stringify([
          pose[1], pose[2], pose[5], pose[3], pose[4], pose[6],
        ])})`);
      await browser.evaluate(`new Promise(resolve=>{function check(){
        if(!document.getElementById('scene').hasAttribute('aria-busy'))return requestAnimationFrame(resolve);
        requestAnimationFrame(check);}check();})`);
      if (name === 'lt3Ceiling') {
        const illuminated = await browser.evaluate(`new Promise(resolve=>{
          const h=window.__hospital,end=performance.now()+2000;
          function check(){
            if(h.scene.children.some(l=>l.isSpotLight&&l.intensity>0&&l.target.position.y===4.5&&l.position.z>29.79))return resolve(true);
            if(performance.now()>end)return resolve(false);
            requestAnimationFrame(check);
          }check();})`);
        assert(illuminated, '按需场景的 LT3 二层平台须由实际灯具照亮');
      }
      screenshots.push(await browser.capture(prefix + '-' + name));
    }
    assert.deepEqual(browser.errors, []);
    results.push({ mobile, full, streamed, screenshots });
  } finally { await browser.close(); }
}
const output = process.env.TEST_ARTIFACTS || path.dirname(results[0].screenshots[0]);
fs.writeFileSync(path.join(output, 'stair-ends-results.json'), JSON.stringify(results, null, 2) + '\n');
console.log(JSON.stringify(results));

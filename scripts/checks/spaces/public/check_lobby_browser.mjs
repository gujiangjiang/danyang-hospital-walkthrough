import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { browserSession } from '../../shared/browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const results = [];
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  try {
    await browser.navigate(origin);
    const phases = await browser.evaluate(`(async()=>{
      const h=window.__hospital,THREE=await import('/node_modules/three/build/three.module.js');
      const geometry=await import('/scripts/checks/shared/scene-geometry.mjs');
      const {checkLobbyEnclosures}=await import('/scripts/checks/spaces/public/check_lobby_enclosures.mjs');
      const {checkLobbyDetails}=await import('/scripts/checks/spaces/public/check_lobby_details.mjs');
      const run=()=>({enclosures:checkLobbyEnclosures(h,THREE,geometry),details:checkLobbyDetails(h,THREE,geometry)}), results={};
      await h.go(1,42,27,42,23,0,.6); results.remote=run();
      const viewed=h.built[1].tasks.filter(t=>t.group).map(t=>t.name);
      if(!viewed.includes('示教会议室')||!viewed.some(n=>n.includes('急诊值班')))throw new Error('内窗后房间未随门厅视角加载');
      const meeting=h.built[1].floor.views.find(v=>v.name.includes('示教'));
      await h.go(2,meeting.x,meeting.z,meeting.lookX,meeting.lookZ); results.active=run();
      await h.go(3,28,16,30,16);
      if(h.built[1].detailRoot)throw new Error('离开门厅后未释放二层房间');
      await h.go(1,42,27,42,23,0,.6); results.released=run();
      results.viewedRooms=viewed;
      const doors=h.built[0].doors.filter(d=>Math.abs(d.z-29.936)<.02&&d.x>39&&d.x<45);
      if(doors.length!==3)throw new Error('住院入口三组原门丢失');
      const open=h.built[0].collision.clear(42,23.5,.235,false);
      if(!open)throw new Error('门厅北侧原开放通道被封堵');
      return {...results,entranceDoors:doors.length,openApproach:open};
    })()`);
    const prefix = mobile ? 'lobby-mobile' : 'lobby-desktop', screenshots = [];
    for (const [name, pose] of Object.entries({
      north: [1, 42, 27, 42, 23, 0, .6],
      east: [1, 47.5, 27.8, 48.8, 25.5, 0, .6],
      west: [1, 36.3, 27.9, 34.4, 26, 0, .72],
      windows: [1, 42.6, 25, 41.9, 23.1, 0, .86],
    })) {
      await browser.evaluate(`window.__hospital.go(...${JSON.stringify(pose)})`);
      await browser.evaluate(`new Promise(resolve=>{function check(){
        if(!document.getElementById('scene').hasAttribute('aria-busy'))return requestAnimationFrame(resolve);
        requestAnimationFrame(check);}check();})`);
      screenshots.push(await browser.capture(prefix + '-' + name));
    }
    assert.deepEqual(browser.errors, []);
    results.push({ mobile, phases, screenshots });
  } finally { await browser.close(); }
}
const output = process.env.TEST_ARTIFACTS || results[0].screenshots[0].replace(/\/[^/]+$/, '');
fs.writeFileSync(path.join(output, 'lobby-results.json'), JSON.stringify(results, null, 2) + '\n');
console.log(JSON.stringify(results));

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { browserSession } from '../shared/browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const results = [];
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  try {
    await browser.navigate(origin);
    const result = await browser.evaluate(`(async()=>{
      const h=window.__hospital,assert=(ok,message)=>{if(!ok)throw new Error(message)};
      assert(h.stream,'Default application must stream');
       const THREE=await import('/node_modules/three/build/three.module.js');
       const {lobbyVisibleFrom,visibleThroughLobbyWindow}=await import('/src/building/structure/lobby-enclosure.js');
      const {checkStreamVisibility}=await import('/scripts/checks/runtime/check_stream_visibility.mjs');
      const visibility=await checkStreamVisibility(h,THREE);
      const initial=h.stream.stats(),visits=[];
      for(let round=0;round<2;round++)for(const world of h.built)for(const view of world.floor.views){
        await h.go(world.floor.id,view.x,view.z,view.lookX,view.lookZ);
        assert(h.stream.nearReady(world.floor.id,h.player.position),'Missing nearby tasks: '+view.name);
        assert(world.collision.clear(h.player.position.x,h.player.position.z),'Blocked viewpoint: '+view.name);
        const lobby=lobbyVisibleFrom(world.floor.id,h.player.position);
        for(const other of h.built.filter(b=>b!==world)){
          const boxes=h.stream.view?.get(other.floor.id);
          const required=task=>lobby&&visibleThroughLobbyWindow(task)
            ||h.stream.visibility.taskVisible(task,boxes);
          if(lobby&&[1,2].includes(other.floor.id)||boxes){
            assert(other.detailRoot&&other.tasks.filter(required).every(t=>h.stream.taskReady(t)),'透窗可见房间未按范围加载');
            assert(other.tasks.filter(t=>h.stream.taskReady(t)).every(required),'加载了透窗不可见的远处陈设');
          }else assert(!other.detailRoot?.visible&&other.tasks.every(t=>!h.stream.taskReady(t)),'不在视野内的楼层仍在绘制');
        }
        assert(world.doors.length===world.floor.doors.length,'Active floor door count changed');
        const visible=new Set();h.scene.traverseVisible(o=>visible.add(o));
        assert(world.tasks.filter(t=>t.show).every(t=>visible.has(t.group)),'Required furniture has a hidden parent: '+view.name);
        visits.push({floor:world.floor.id,name:view.name,round,...h.stream.stats()});
      }
      await h.go(2,2.8,28.72,2.7,28.05);
      let operating=h.built[1].detailGroups;
      let control=[...operating].find(g=>g.userData.operatingRoom)?.userData.operatingRoom.control;
      assert(control,'Operating control must load');
      control.setBrightness(.35);if(control.state.running)control.toggleTimer();
      const first=h.built[0].floor.views[0];await h.go(1,first.x,first.z,first.lookX,first.lookZ);
      await h.go(2,2.8,28.72,2.7,28.05);
      control=[...h.built[1].detailGroups].find(g=>g.userData.operatingRoom)?.userData.operatingRoom.control;
      assert(control.state.brightness===.35&&!control.state.running,'Control state lost after unload');
      await h.go(1,first.x,first.z,first.lookX,first.lookZ);
      const final=h.stream.stats();
      assert(final.unloads>0,'No resource unloads');
      assert(final.geometryBytes<initial.geometryBytes*1.1,'Resident geometry grew after revisiting');
      assert(final.canvasBytes<=initial.canvasBytes*1.02,'Resident canvases grew after revisiting');
      assert(final.geometryBytes<50*1024*1024,'Initial area geometry exceeded budget');
      assert(h.built[0].doors.length===h.built[0].floor.doors.length,'Door count changed');
      return {initial,final,visits,visibility,controlStateRetained:true};
    })()`);
    result.navigation = await browser.evaluate(`(async()=>{
      const {checkStreamNavigation}=await import('/scripts/checks/runtime/check_stream_navigation.mjs');
      const stairs=await fetch('/src/data/config/stairs.json').then(r=>r.json());
      return checkStreamNavigation(window.__hospital,stairs);
    })()`);
    await browser.evaluate(`document.getElementById('overviewToggle').click()`);
    await browser.evaluate(`new Promise((resolve,reject)=>{const end=performance.now()+30000;function tick(){if(document.body.classList.contains('floor-overview')&&window.__hospital.built[0].tasks.every(t=>t.group))return resolve(true);if(performance.now()>end)return reject(new Error('Overview timeout'));requestAnimationFrame(tick);}tick();})`);
    assert.equal(await browser.evaluate(`window.__hospital.built[0].tasks.every(t=>t.group)`), true);
    result.overview = await browser.capture(mobile ? 'stream-mobile-overview' : 'stream-desktop-overview');
    await browser.evaluate(`document.getElementById('overviewToggle').click()`);
    result.screenshot = await browser.capture(mobile ? 'stream-mobile-start' : 'stream-desktop-start');
    result.heap = await browser.command('Runtime.getHeapUsage');
    assert.deepEqual(browser.errors, []);
    const catalog = await browser.evaluate('window.__hospital.built.map(b=>b.floor.views.map(v=>v.name))');
    await browser.navigate(new URL('../../../dist/index.html', import.meta.url).href);
    assert.equal(await browser.evaluate('typeof window.__hospital'), 'undefined');
    await browser.evaluate(`document.getElementById('enter').click()`);
    const offline = await browser.evaluate(`(async()=>{
      let visited=0;
      for(const [floor,names] of ${JSON.stringify(catalog)}.entries())for(const name of names){
        document.getElementById('openGuide').click();document.querySelectorAll('#guideTabs button')[floor].click();
        const button=[...document.querySelectorAll('#viewList button')].find(b=>b.querySelector('strong')?.textContent===name);
        if(!button)throw new Error('Missing offline viewpoint: '+name);button.click();
         await new Promise((resolve,reject)=>{const end=performance.now()+20000;function tick(){if(!document.getElementById('guide').open&&!document.getElementById('scene').hasAttribute('aria-busy'))return resolve();if(performance.now()>end)return reject(new Error('Offline jump timeout: '+name));requestAnimationFrame(tick);}tick();});
        visited++;
      }
      return visited;
    })()`);
    assert.equal(offline, catalog.reduce((count, names) => count + names.length, 0));
    assert.deepEqual(browser.errors, []);
    results.push({ mobile, browser: browser.version.product, ...result, offlineViewpoints: offline });
  } finally { await browser.close(); }
}
const file = path.join(process.env.TEST_ARTIFACTS || path.join(os.tmpdir(), 'opencode'), 'streaming-validation.json');
fs.writeFileSync(file, JSON.stringify(results, null, 2));
console.log(JSON.stringify({ file, results: results.map(r => ({ mobile: r.mobile, initial: r.initial, final: r.final,
  visits: r.visits.length, visibility: r.visibility, offlineViewpoints: r.offlineViewpoints, controlStateRetained: r.controlStateRetained,
  navigation: r.navigation })) }, null, 2));

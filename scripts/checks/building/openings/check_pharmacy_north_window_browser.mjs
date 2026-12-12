import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { browserSession } from '../../shared/browser-session.mjs';
import { installReviewMapProbe } from '../../shared/review-viewpoints.mjs';

// Probe the visible, batched surfaces at 建筑14 WINDOW1952–1957 / M1523.
// The east jamb's old closed return put white and stone faces at the same depth.
export function checkPharmacyNorthWindow(h, T) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const world = h.built[0], meshes = [];
  h.scene.updateMatrixWorld(true);
  world.group.traverseVisible(object => {
    if (object.isMesh && !object.material.transparent) meshes.push(object);
  });
  let surfaceRays = 0, frameRays = 0;
  const surface = (point, normal, label, color) => {
    const hits = new T.Raycaster(point.clone().addScaledVector(normal, .15),
      normal.clone().negate(), 0, .16).intersectObjects(meshes, false);
    const front = hits.filter(hit => hit.face.normal.clone().transformDirection(hit.object.matrixWorld).dot(normal) > .99);
    const nearest = front.filter(hit => Math.abs(hit.distance - .15) < .0005);
    assert(nearest.length === 1 && (!color || nearest[0].object.material.color.getHex() === color),
      `药房北窗接头缺面或同面重叠：${label} / ${nearest.length}`);
    surfaceRays++;
  };
  for (const y of [.947, 1.437, 2.183, 2.493]) for (const side of [-1, 1]) {
    // Stay within the former 12 mm return, beside the original WALL1946.
    for (const x of [4.2387, 4.2411, 4.2443])
      surface(new T.Vector3(x, y, side < 0 ? 3.18 : 3.42), new T.Vector3(0, 0, side), `东窗垛/${x}/${y}/${side}`);
  }
  for (const y of [1.137, 1.693, 2.193]) for (const side of [-1, 1]) {
    // Each side of the common stop has its own half-frame, with no crossing trim.
    surface(new T.Vector3(1.8291, y, 3.302 + side * .126), new T.Vector3(0, 0, side), `外门止口/${y}/${side}`, 0xa0aba1);
    surface(new T.Vector3(1.8451, y, 3.302 + side * .0402), new T.Vector3(0, 0, side), `共用窗立框/${y}/${side}`, 0x657978);
  }
  for (const x of [2.139, 2.713, 3.489, 3.917]) for (const y of [.879, 2.497]) for (const side of [-1, 1]) {
    surface(new T.Vector3(x, y, 3.302 + side * .0402), new T.Vector3(0, 0, side), `横框/${x}/${y}/${side}`, 0x657978);
    frameRays++;
  }
  assert(!world.collision.clear(3.49, 3.302, .02, false), '药房北侧固定窗丢失通行碰撞');
  return { surfaceRays, frameRays, collisionSamples: 1 };
}

async function checkOffline(browser, mobile) {
  await browser.command('Network.enable');
  await browser.command('Network.emulateNetworkConditions', { offline: true, latency: 0,
    downloadThroughput: 0, uploadThroughput: 0 });
  await browser.navigate(new URL('../../../../dist/index.html', import.meta.url).href);
  assert.equal(await browser.evaluate('typeof window.__hospital'), 'undefined');
  await browser.evaluate(`(${installReviewMapProbe})([-3.1,-2.75,70.4,49.9]);
    document.getElementById('enter').click();document.getElementById('openGuide').click();
    const button=[...document.querySelectorAll('#viewList button')].find(b=>b.querySelector('strong')?.textContent==='急诊摆药工作区');
    button.closest('details').open=true;button.click();`);
  await browser.evaluate(`new Promise((resolve,reject)=>{const end=performance.now()+30000;function tick(){
    if(window.__auditMapPose&&Math.hypot(__auditMapPose.x-3.85,__auditMapPose.z-4.82)<.05
      &&!document.getElementById('scene').hasAttribute('aria-busy'))return resolve();
    if(performance.now()>end)return reject(Error('离线药房加载超时'));requestAnimationFrame(tick);}tick();})`);
  const wait = ms => browser.evaluate(`new Promise(resolve=>setTimeout(resolve,${ms}))`);
  const pose = () => browser.evaluate('({...window.__auditMapPose})');
  const angle = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  const turn = async yaw => {
    const dx = -angle(yaw, (await pose()).yaw) / (.00217 * (mobile ? 1.72 : 1.32));
    const count = Math.max(1, Math.ceil(Math.abs(dx) / (mobile ? 100 : 400)));
    const center = await browser.evaluate(`(()=>{const r=document.getElementById('scene').getBoundingClientRect();
      return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
    for (let i = 0; i < count; i++) {
      if (mobile) {
        const point = { ...center, id: 1, radiusX: 1, radiusY: 1, force: 1 };
        await browser.command('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
        await browser.command('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...point, x: center.x + dx / count }] });
        await browser.command('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else {
        for (const [type, buttons, x] of [['mousePressed', 1, center.x], ['mouseMoved', 1, center.x + dx / count], ['mouseReleased', 0, center.x + dx / count]])
          await browser.command('Input.dispatchMouseEvent', { type, x, y: center.y, buttons, button: 'left', clickCount: Number(type !== 'mouseMoved') });
      }
    }
    await wait(100);
    assert(Math.abs(angle(yaw, (await pose()).yaw)) < .035, '离线转向异常');
  };
  const walk = async target => {
    for (let i = 0; i < 24; i++) {
      const p = await pose(), distance = Math.hypot(p.x - target[0], p.z - target[1]);
      if (distance < .075) return;
      await turn(Math.atan2(p.x - target[0], p.z - target[1]));
      await browser.command('Input.dispatchKeyEvent', { type: 'keyDown', key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87 });
      try { await wait(Math.min(1000, distance / 1.72 * 890 + 45)); }
      finally { await browser.command('Input.dispatchKeyEvent', { type: 'keyUp', key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87 }); }
      await wait(120);
    }
    throw Error('离线药房北门通行受阻：' + JSON.stringify(await pose()));
  };
  for (const target of [[1.0855, 4.15], [1.0855, 2.35], [2.5, 2.35], [2.5, 1.65]]) await walk(target);
  const screenshots = [];
  for (const yaw of [Math.atan2(2.5 - 3.04, 1.65 - 3.3) - .12, Math.atan2(2.5 - 3.04, 1.65 - 3.3) + .12]) {
    await turn(yaw);
    screenshots.push(await browser.capture(`pharmacy-north-offline-${mobile ? 'touch' : 'desktop'}-${screenshots.length}`));
  }
  assert.equal(await browser.evaluate('navigator.onLine'), false);
  return { at: await pose(), walkedThroughNorthDoor: true, screenshots };
}

async function main() {
  const results = [];
  const offlineOnly = process.argv.includes('--offline-only');
  for (const mobile of [false, true]) {
    const browser = await browserSession({ mobile });
    try {
      const modes = [];
      for (const mode of offlineOnly ? [] : ['full', 'streaming']) {
        await browser.navigate(new URL(mode === 'full' ? '?scene=full' : '', process.env.TEST_URL || 'http://127.0.0.1:5196/').href);
        const geometry = await browser.evaluate(`(async () => {
          const h = window.__hospital, T = await import('/node_modules/three/build/three.module.js');
          await h.go(1, 2.5, 1.65, 3.04, 3.3, .02, 0);
          return (${checkPharmacyNorthWindow.toString()})(h, T);
        })()`);
        modes.push({ mode, geometry });
      }
      const screenshots = [];
      for (const [name, pose] of offlineOnly ? [] : [
        ['front', [1, 2.5, 1.65, 3.04, 3.3, .02, 0]],
        ['west', [1, .65, 2.92, 3.04, 3.3, .02, .03]],
        ['east', [1, 4.85, 2.93, 3.55, 3.3, .02, .04]],
      ]) {
        await browser.evaluate(`(async()=>{await window.__hospital.go(...${JSON.stringify(pose)});
          await new Promise((resolve,reject)=>{const end=performance.now()+30000;function tick(){
            if(!document.getElementById('scene').hasAttribute('aria-busy')&&document.getElementById('streamStatus').hidden)
              return requestAnimationFrame(()=>requestAnimationFrame(resolve));
            if(performance.now()>end)return reject(Error('药房窗边观察点加载超时'));requestAnimationFrame(tick);}tick();});})()`);
        screenshots.push(await browser.capture(`pharmacy-north-${mobile ? 'touch' : 'desktop'}-${name}`));
      }
      assert.deepEqual(browser.errors, []);
      const offline = await checkOffline(browser, mobile);
      assert.deepEqual(browser.errors, []);
      results.push({ mobile, modes, screenshots, offline });
    } finally { await browser.close(); }
  }
  const output = path.join(process.env.TEST_ARTIFACTS || path.dirname(results[0].offline.screenshots[0]),
    `pharmacy-north-window-${offlineOnly ? 'offline' : 'validation'}.json`);
  fs.writeFileSync(output, JSON.stringify(results, null, 2) + '\n');
  console.log(JSON.stringify({ output, results }, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === new URL(import.meta.url).pathname) await main();

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { browserSession } from '../../shared/browser-session.mjs';
import { installReviewMapProbe } from '../../shared/review-viewpoints.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';

// Read vertices from the installed model, including capped/rotated housings.
function measureSlides(h, THREE) {
  const result = [];
  for (const world of h.built) world.group.traverse(node => {
    const spec = node.userData.medicalSlide;
    if (!spec) return;
    const track = node.getObjectByName('横拉门上导轨');
    const bounds = new THREE.Box3().setFromObject(track).applyMatrix4(node.matrixWorld.clone().invert());
    const strips = node.getObjectByName('横拉门门边密封框').children;
    const sealDepth = Math.max(...strips.map(strip => {
      const b = new THREE.Box3().setFromObject(strip).applyMatrix4(node.matrixWorld.clone().invert());
      return b.max.z - b.min.z;
    }));
    result.push({ floor: world.floor.id, x: node.position.x, z: node.position.z,
      openLimit: spec.openLimit, leafWidth: spec.leafWidth, travel: spec.travel, fullTravel: spec.fullTravel,
      overlap: spec.overlap, standoff: spec.standoff, sealDepth,
      trackLength: bounds.max.x - bounds.min.x, trackDepth: bounds.max.z - bounds.min.z,
      trackWallGap: Math.min(bounds.min.z * spec.face, bounds.max.z * spec.face) - spec.depth / 2,
      closedEndMargin: -spec.leafWidth / 2 - bounds.min.x,
      parkedEndMargin: bounds.max.x - (spec.travel + spec.leafWidth / 2),
      clearOpening: Math.min(spec.width, spec.travel - spec.overlap) });
  });
  return result;
}

const results = [];
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  const mode = mobile ? 'touch' : 'desktop';
  const frames = () => browser.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  const measure = () => browser.evaluate(`(async()=>{
    const THREE=await import('/node_modules/three/build/three.module.js');
    window.__hospital.scene.updateMatrixWorld(true);
    return (${measureSlides.toString()})(window.__hospital,THREE);
  })()`);
  try {
    await browser.navigate(new URL('?scene=full', origin).href);
    console.error(`${mode}: checking all five medical doors and adjacent doors`);
    const checks = await browser.evaluate(`(async()=>{
      const THREE=await import('/node_modules/three/build/three.module.js');
      const {doorRoom}=await import('/src/building/openings/door-specs.js');
      const {default:source}=await import('/src/data/generated/plan-data.json');
      const {medicalDoorDimensions}=await import('/src/building/openings/medical-door-fitouts.js');
      const {checkMedicalDoors,checkMedicalTrackRendering}=await import('/scripts/checks/building/openings/check_medical_doors.mjs');
      const dimensions=[];
      for(const limit of [undefined,0,.35,.92,1,-.2,1.2,NaN,Infinity]) {
        const size=medicalDoorDimensions(1.5,2.22,{openLimit:limit});
        const expected=Number.isFinite(limit)?Math.max(0,Math.min(1,limit)):1;
        if(size.openLimit!==expected||Math.abs(size.travel-1.56*expected)>.000001
          ||Math.abs(size.leafWidth-1.58)>.000001)throw new Error('开启限制边界处理有误');
        dimensions.push({input:String(limit),limit:size.openLimit,travel:size.travel});
      }
      const h=window.__hospital;
      const medical=checkMedicalDoors(h,THREE,source.floors,doorRoom);
      const rendering=checkMedicalTrackRendering(h,THREE);
      const corners=await (await import('/scripts/checks/building/openings/check_frame_corners.mjs')).checkFrameCorners(h,THREE,{structure:false});
      const clinical=(await import('/scripts/checks/spaces/clinical/check_clinical_shell.mjs')).checkClinicalShell(h,THREE);
      return {dimensions,medical,rendering,corners,clinical};
    })()`);
    const full = await measure();
    assert.equal(full.length, 5);
    assert.equal(checks.medical.limitedDoors, 1);

    const screenshots = [];
    for (const [name, pose, open] of [
      ['closed', [2, 4.45, 23.05, 2.70, 24.691, 4.5, .15], false],
      ['open', [2, 2.4425, 23.45, 3.3, 24.691, 4.5, .15], true],
      ['parking-edge', [2, 4.4, 23.9, 4.7, 24.5, 4.5, .25], true],
    ]) {
      await browser.evaluate(`(async()=>{
        const h=window.__hospital;
        document.querySelector('input[name=doorMode][value=manual]').click();
        await h.go(...${JSON.stringify(pose)});
        const d=h.built[1].doors.find(d=>Math.hypot(d.x-2.4425,d.z-24.691)<.002);
        d.hold=0;d.update(10,null,'manual');
        if(${open}){d.activate();d.update(.5,null,'manual');d.hold=100;}
      })()`);
      await frames();
      const { data } = await browser.command('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
      const file = path.join(browser.output, `medical-limit-${mode}-${name}.jpg`);
      fs.writeFileSync(file, Buffer.from(data, 'base64')); screenshots.push(file);
    }

    console.error(`${mode}: checking streamed floor release and reconstruction`);
    await browser.navigate(origin);
    const streaming = [];
    for (const floor of [1, 2, 3, 1, 2]) {
      await browser.evaluate(`(async()=>{
        const h=window.__hospital,v=h.built[${floor - 1}].floor.views[0];
        await h.go(${floor},v.x,v.z,v.lookX,v.lookZ);
        if(h.built.some((b,i)=>i!==${floor - 1}&&b.detailRoot))throw new Error('旧楼层详情未释放');
      })()`);
      const measured = await measure();
      assert.deepEqual(measured, full.filter(item => item.floor === floor));
      streaming.push({ floor, slides: measured });
    }

    // Check real handle input and walk both ways through the limited opening.
    const walking = [];
    for (const doorMode of ['manual', 'auto']) {
      await browser.evaluate(`(async()=>{
        const h=window.__hospital;
        document.querySelector('input[name=doorMode][value=${doorMode}]').click();
        await h.go(2,2.4425,23.791,2.4425,24.691,4.5,-.12);
        const d=h.built[1].doors.find(d=>Math.hypot(d.x-2.4425,d.z-24.691)<.002);
        d.hold=0;d.update(10,null,'manual');
      })()`);
      await frames();
      if (doorMode === 'manual') {
        const point = await browser.evaluate(`(()=>{
          const b=document.getElementById('interact');
          if(b.hidden||!/拉手开门|Pull handle/.test(b.textContent))throw new Error('限位门拉手提示不可用');
          const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};
        })()`);
        if (mobile) {
          await browser.command('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...point, id: 1 }] });
          await browser.command('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        } else {
          await browser.command('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyE', key: 'e', windowsVirtualKeyCode: 69 });
          await browser.command('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyE', key: 'e', windowsVirtualKeyCode: 69 });
        }
      }
      await browser.evaluate('new Promise(r=>setTimeout(r,600))');
      for (const [code, key, sign] of [['KeyW', 'w', 1], ['KeyS', 's', -1]]) {
        const start = await browser.evaluate('window.__hospital.player.position.z');
        await browser.command('Input.dispatchKeyEvent', { type: 'keyDown', code, key, windowsVirtualKeyCode: key.toUpperCase().charCodeAt(0) });
        try { await browser.evaluate('new Promise(r=>setTimeout(r,1100))'); }
        finally { await browser.command('Input.dispatchKeyEvent', { type: 'keyUp', code, key, windowsVirtualKeyCode: key.toUpperCase().charCodeAt(0) }); }
        const end = await browser.evaluate('window.__hospital.player.position.z');
        assert.ok(sign * (end - start) > 1.2, `限位门实际往返受阻：${doorMode}/${start}/${end}`);
        walking.push({ doorMode, direction: key, start, end });
      }
    }

    await browser.navigate(new URL('../../../../dist/index.html', import.meta.url).href);
    assert.equal(await browser.evaluate('typeof window.__hospital'), 'undefined');
    await browser.evaluate(`(${installReviewMapProbe.toString()})([-3.1,-2.75,70.4,49.9]);document.getElementById('enter').click()`);
    const offline = [];
    for (const [floor, name] of [[1, 'CT 检查室'], [1, 'DR 检查室'], [2, '急诊手术室'],
      [2, 'DSA'], [2, 'DSA 控制室'], [2, '刷手准备']]) {
      await browser.evaluate(`(async()=>{
        document.getElementById('openGuide').click();document.querySelectorAll('#guideTabs button')[${floor - 1}].click();
        const b=[...document.querySelectorAll('#viewList button')].find(b=>b.querySelector('strong')?.textContent===${JSON.stringify(name)});
        if(!b)throw new Error('离线地图缺少'+${JSON.stringify(name)});
        b.closest('details').open=true;b.click();
        await new Promise(r=>{function tick(){if(!document.getElementById('guide').open&&!document.getElementById('scene').hasAttribute('aria-busy'))return r();requestAnimationFrame(tick);}tick();});
      })()`);
      offline.push({ name, pose: await browser.evaluate('({...window.__auditMapPose})') });
    }
    assert.deepEqual(browser.errors, []);
    results.push({ mobile, browser: browser.version.product, checks, full, streaming, walking, offline, screenshots, errors: browser.errors });
  } finally { await browser.close(); }
}
const file = path.join(process.env.TEST_ARTIFACTS || path.dirname(results[0].screenshots[0]), 'medical-limit-validation.json');
fs.writeFileSync(file, JSON.stringify(results, null, 2));
console.log(JSON.stringify({ file, devices: results.map(r => ({ mobile: r.mobile, checks: r.checks,
  floorVisits: r.streaming.map(s => s.floor), walking: r.walking, offline: r.offline.length, screenshots: r.screenshots, errors: r.errors })) }, null, 2));

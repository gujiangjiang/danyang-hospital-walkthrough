import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { browserSession } from '../../shared/browser-session.mjs';
import { installReviewMapProbe } from '../../shared/review-viewpoints.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const offline = process.env.TEST_OFFLINE === '1';
const results = [];
for (const mobile of offline ? [false] : [false, true]) {
  const browser = await browserSession({ mobile });
  const mode = mobile ? 'touch' : 'desktop';
  try {
    if (!offline) {
      await browser.navigate(origin);
      const result = await browser.evaluate(`(async () => {
        const h = window.__hospital;
        const assert = (ok, message) => { if (!ok) throw new Error(message); };
        const settle = async () => { const until = performance.now() + 180;
          while (performance.now() < until) await new Promise(requestAnimationFrame); };
        const lightGroup = () => h.built[0].overhead.userData.triageLighting;
        const count = group => group.children.filter(child => child.isLight).length;
        await h.go(1, 21.8, 38.5, 25.4, 42.1, 0, .105); await settle();
        const first = lightGroup();
        assert(first?.visible && count(first) === 11, '分诊附近未加载完整双面洗墙和工作灯');
        const THREE = await import('/node_modules/three/build/three.module.js');
        const rows = { front: 0, rear: 0, task: 0 };
        for (const lamp of first.children.filter(child => child.isLight)) {
          const target = lamp.target.getWorldPosition(new THREE.Vector3());
          assert(target.distanceTo(lamp.getWorldPosition(new THREE.Vector3())) > 1.2, '光源未指向玻璃或工作面');
          if (target.y < 1) rows.task++; else if (lamp.name.includes('wash-front')) rows.front++; else rows.rear++;
        }
        assert(rows.front === 4 && rows.rear === 3 && rows.task === 4, '双面照明及工作照明数量错误');
        document.getElementById('overviewToggle').click();
        assert(!h.built[0].overhead.visible, '俯视时未隐藏分诊顶面及灯组');
        document.getElementById('overviewToggle').click();
        assert(h.built[0].overhead.visible, '退出俯视后顶面未恢复');
        await h.go(1, 10, 7, 14, 7); await settle();
        assert(!first.visible, '离开分诊区域后重点灯仍启用');
        await h.go(3, 19.91, 18.48, 19.91, 25); await settle();
        assert(!first.parent?.visible || !first.visible, '跨层后旧分诊灯组仍启用');
        await h.go(1, 22.1, 38.1, 25.15, 41.88, 0, .38); await settle();
        const rebuilt = lightGroup();
        assert(rebuilt?.visible && count(rebuilt) === 11, '返回分诊后灯组未正确恢复');
        assert(h.stream.nearReady(1, h.player.position), '分诊家具或建筑未加载完成');
        return { rows, rebuilt: rebuilt !== first, lights: count(rebuilt), ready: true };
      })()`);
      assert(result.rebuilt, 'The first-floor shell was not unloaded/rebuilt during the visit');
      results.push({ mode, ...result, screenshot: await browser.capture(`triage-ceiling-${mode}`) });
    } else {
      await browser.navigate(new URL('../../../../dist/index.html', import.meta.url).href);
      assert.equal(await browser.evaluate('typeof window.__hospital'), 'undefined');
      await browser.evaluate(`(${installReviewMapProbe})([-3.1,-2.75,70.4,49.9]); document.getElementById('enter').click();
        document.getElementById('openGuide').click();
        const button = [...document.querySelectorAll('#viewList button')].find(b => b.querySelector('strong')?.textContent === '急救大厅');
        button.closest('details').open = true; button.click();`);
      await browser.evaluate(`new Promise((resolve, reject) => { const until = performance.now() + 30000;
        function frame() { if (!document.getElementById('scene').hasAttribute('aria-busy') && Math.abs(window.__auditMapPose.z - 43) < .55) return resolve();
          if (performance.now() > until) return reject(new Error('离线急救大厅未就绪')); requestAnimationFrame(frame); } frame(); })`);
      // Walk toward the corner through ordinary input, observing the real minimap.
      for (const targetZ of [41.6, 40.2]) {
        await browser.command('Input.dispatchKeyEvent', { type: 'keyDown', key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87 });
        try {
          await browser.evaluate(`new Promise((resolve, reject) => { const until = performance.now() + 6000;
            function frame() { if (window.__auditMapPose.z <= ${targetZ}) return resolve();
              if (performance.now() > until) return reject(new Error('离线接近分诊失败')); requestAnimationFrame(frame); } frame(); })`);
        } finally { await browser.command('Input.dispatchKeyEvent', { type: 'keyUp', key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87 }); }
      }
      for (const [method, params] of [
        ['mousePressed', { x: 720, y: 500, buttons: 1, clickCount: 1 }],
        ['mouseMoved', { x: 1350, y: 360, buttons: 1 }],
        ['mouseReleased', { x: 1350, y: 360, buttons: 0, clickCount: 1 }],
      ]) await browser.command('Input.dispatchMouseEvent', { type: method, button: 'left', ...params });
      await browser.evaluate(`new Promise((resolve, reject) => { const until = performance.now() + 30000; let readySince = 0;
        function frame() { const now = performance.now();
          if (document.getElementById('scene').hasAttribute('aria-busy')) readySince = 0;
          else { readySince ||= now; if (now - readySince > 350) return resolve(); }
          if (now > until) return reject(new Error('离线转向后的分诊区域未加载完成')); requestAnimationFrame(frame); } frame(); })`);
      const at = await browser.evaluate('window.__auditMapPose');
      assert(at.x > 16 && at.x < 18 && at.z < 40.5, 'Offline walk did not reach the hall inspection position');
      results.push({ mode: 'offline', at, screenshot: await browser.capture('triage-ceiling-offline') });
    }
    assert.deepEqual(browser.errors, []);
  } finally { await browser.close(); }
}
const file = path.join(process.env.TEST_ARTIFACTS || path.dirname(results[0].screenshot),
  offline ? 'triage-ceiling-offline.json' : 'triage-ceiling-streaming.json');
fs.writeFileSync(file, JSON.stringify(results, null, 2));
console.log(JSON.stringify({ file, results }, null, 2));

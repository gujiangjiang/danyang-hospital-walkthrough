import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { browserSession } from '../shared/browser-session.mjs';

const offline = process.env.TEST_OFFLINE === '1';
const results = [];
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  try {
    if (offline) {
      await browser.command('Network.enable');
      await browser.command('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    }
    await browser.navigate(offline ? new URL('../../../dist/index.html', import.meta.url).href : process.env.TEST_URL || 'http://127.0.0.1:5196/');
    await browser.evaluate(`(async () => {
      document.getElementById('enter').click();
      document.getElementById('openGuide').click();
      document.querySelectorAll('#guideTabs button')[0].click();
      const view = [...document.querySelectorAll('#viewList button')].find(b => b.querySelector('strong')?.textContent === '急诊妇科');
      if (!view) throw Error('缺少妇科观察点');
      view.closest('details').open = true; view.click();
      const end = performance.now() + 45000;
      while (document.getElementById('guide').open || document.getElementById('scene').hasAttribute('aria-busy') || document.getElementById('interact').hidden) {
        if (performance.now() > end) throw Error('妇科围帘提示未显示');
        await new Promise(requestAnimationFrame);
      }
    })()`);
    const label = () => browser.evaluate(`document.getElementById('interactText').textContent`);
    // The status prompt refreshes every 105 ms, independently of animation.
    const frame = () => browser.evaluate(`new Promise(resolve => {
      const end = performance.now() + 260;
      function next() { if (performance.now() >= end) resolve(); else requestAnimationFrame(next); }
      requestAnimationFrame(next);
    })`);
    const point = await browser.evaluate(`(() => {
      for (const [x, y] of [[20, innerHeight * .5], [innerWidth * .2, innerHeight * .55], [innerWidth * .8, innerHeight * .5]])
        if (document.elementFromPoint(x, y)?.id === 'scene') return { x, y };
      throw Error('找不到按钮外的场景点击位置');
    })()`);
    const click = async ({ x, y }, button = 'left') => {
      if (mobile && button === 'left') {
        await browser.command('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        await browser.command('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else {
        await browser.command('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button, buttons: button === 'left' ? 1 : 2, clickCount: 1 });
        await browser.command('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button, buttons: 0, clickCount: 1 });
      }
      await frame();
    };
    const clickPrompt = async () => {
      const p = await browser.evaluate(`(() => {
        const r = document.getElementById('interactText').getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      })()`);
      await click(p);
    };
    const key = async repeat => {
      await browser.command('Input.dispatchKeyEvent', { type: 'keyDown', key: 'e', code: 'KeyE', windowsVirtualKeyCode: 69, autoRepeat: repeat });
      await browser.command('Input.dispatchKeyEvent', { type: 'keyUp', key: 'e', code: 'KeyE', windowsVirtualKeyCode: 69 });
      await frame();
    };
    const initial = await label();
    assert.equal(initial, '拉开围帘');
    await click(point); assert.equal(await label(), initial, '按钮外点击不应拉帘');
    if (!mobile) { await click(point, 'right'); assert.equal(await label(), initial, '右键不应拉帘'); }
    await clickPrompt();
    const opened = await label();
    assert.equal(opened, '拉合围帘', '点击提示文字须只开帘一次');
    await click(point); assert.equal(await label(), opened, '开帘后按钮外点击不应合帘');
    await key(true); assert.equal(await label(), opened, '长按E的重复键不得再次触发');
    await key(false); assert.equal(await label(), initial, 'E键须保留快捷开合');
    if (mobile) {
      await browser.command('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
      await browser.command('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: point.x + 18, y: point.y }] });
      await browser.command('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else {
      await browser.command('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', buttons: 1, clickCount: 1 });
      await browser.command('Input.dispatchMouseEvent', { type: 'mouseMoved', x: point.x + 18, y: point.y, button: 'left', buttons: 1 });
      await browser.command('Input.dispatchMouseEvent', { type: 'mouseReleased', x: point.x + 18, y: point.y, button: 'left', buttons: 0, clickCount: 1 });
    }
    await frame(); assert.equal(await label(), initial, '拖拽环顾不应拉帘');
    await clickPrompt(); assert.equal(await label(), opened, '拖拽后仍可点击按钮');
    assert.deepEqual(browser.errors, []);
    results.push({ mobile, offline, outsideClick: true, promptClick: true, keyboard: true, repeatIgnored: true, drag: true });
  } finally { await browser.close(); }
}
const output = process.env.TEST_ARTIFACTS || path.join(os.tmpdir(), 'opencode');
fs.writeFileSync(path.join(output, `curtain-interaction${offline ? '-offline' : ''}.json`), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results));

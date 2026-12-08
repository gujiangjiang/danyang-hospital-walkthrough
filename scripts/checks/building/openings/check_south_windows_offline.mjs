import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { browserSession } from '../../shared/browser-session.mjs';
import { installReviewMapProbe } from '../../shared/review-viewpoints.mjs';

const artifact = new URL('../../../../dist/index.html', import.meta.url);
const html = fs.readFileSync(artifact, 'utf8');
assert(!/<(?:script|link)\b[^>]*(?:src|href)=["'](?:https?:|\/)/i.test(html), 'Offline artifact has an external code dependency');
const views = [
  [1, '急诊综合科', [3.0, 39.6006], .018],
  [1, '急诊候诊区', [11.2, 43.8], .018],
  [2, '恢复区', [2.6, 39.6006], -.12],
  [3, 'EICU办公室', [16.25, 39.6006], -.22],
  [3, 'EICU值班室', [10.2, 39.6006], -.32],
];
const results = [];
let output;
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  output = browser.output;
  try {
    await browser.command('Network.enable');
    await browser.command('Network.emulateNetworkConditions', {
      offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1,
    });
    await browser.navigate(artifact.href);
    assert.equal(await browser.evaluate('typeof window.__hospital'), 'undefined');
    await browser.evaluate(`document.getElementById('enter').click();
      (${installReviewMapProbe.toString()})([-3.1,-2.75,70.4,49.9]);`);
    const frames = (count = 12) => browser.evaluate(`new Promise(resolve=>{let n=${count};function tick(){if(--n<=0)return resolve();requestAnimationFrame(tick)}tick()})`);
    const pose = () => browser.evaluate('({...window.__auditMapPose})');
    const mouse = (type, x, y, buttons = 0) => browser.command('Input.dispatchMouseEvent',
      { type, x, y, buttons, button: type !== 'mouseMoved' || buttons & 1 ? 'left' : 'none',
        clickCount: type === 'mouseMoved' ? 0 : 1 });
    const touch = (type, x, y) => browser.command('Input.dispatchTouchEvent', {
      type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }],
    });
    const sensitivity = await browser.evaluate("matchMedia('(pointer: coarse)').matches ? 1.72 : 1.32");
    for (const [floor, room, target, initialPitch] of views) {
      await browser.evaluate(`(async()=>{
        document.getElementById('openGuide').click();
        document.querySelectorAll('#guideTabs button')[${floor - 1}].click();
        const button=[...document.querySelectorAll('#viewList button')].find(b=>b.querySelector('strong')?.textContent===${JSON.stringify(room)});
        if(!button)throw new Error('Offline map viewpoint missing: '+${JSON.stringify(room)});
        button.click();
        await new Promise((resolve,reject)=>{const end=performance.now()+45000;function tick(){
          if(!document.getElementById('guide').open&&!document.getElementById('scene').hasAttribute('aria-busy'))return resolve();
          if(performance.now()>end)return reject(new Error('Offline room preparation timed out'));
          requestAnimationFrame(tick)}tick()});
      })()`);
      await frames();
      const before = await pose(), yaw = Math.atan2(before.x - target[0], before.z - target[1]);
      const delta = Math.atan2(Math.sin(yaw - before.yaw), Math.cos(yaw - before.yaw));
      const dx = -delta / (.00217 * sensitivity), dy = initialPitch / (.00217 * sensitivity);
      const steps = Math.max(1, Math.ceil(Math.abs(dx) / (mobile ? 110 : 450)));
      const x = mobile ? 180 : 700, y = mobile ? 360 : 420;
      for (let i = 0; i < steps; i++) {
        if (mobile) await touch('touchStart', x, y);
        else await mouse('mousePressed', x, y, 1);
        await frames(2);
        // Avoid a tiny turn being interpreted as a click on nearby equipment.
        if (Math.hypot(dx / steps, dy / steps) <= 6) {
          if (mobile) await touch('touchMove', x + 12, y);
          else await mouse('mouseMoved', x + 12, y, 1);
          await frames(2);
        }
        if (mobile) await touch('touchMove', x + dx / steps, y + dy / steps);
        else await mouse('mouseMoved', x + dx / steps, y + dy / steps, 1);
        await frames(2);
        if (mobile) await touch('touchEnd');
        else await mouse('mouseReleased', x + dx / steps, y + dy / steps);
      }
      await frames();
      const after = await pose();
      assert(Math.abs(Math.atan2(Math.sin(yaw - after.yaw), Math.cos(yaw - after.yaw))) < .035,
        'Offline view did not turn toward the source window: ' + JSON.stringify({ room, mobile, before, after, yaw, delta }));
      const screenshot = await browser.capture(`south-windows-offline-${mobile ? 'touch' : 'desktop'}-${floor}-${results.length}`);
      // Inspect rendered sky in the central view, independent of model metadata.
      const pixels = JSON.parse(execFileSync('python3', ['-c',
        `from PIL import Image;import sys,json
im=Image.open(sys.argv[1]).convert('RGB');w,h=im.size
im=im.crop((int(w*.18),int(h*.24),int(w*.82),int(h*.80)))
n=sum(b>g*1.05 and b>r*1.14 and b>100 for r,g,b in im.getdata())
print(json.dumps(dict(skyPixels=n,area=im.width*im.height)))`, screenshot], { encoding: 'utf8' }));
      assert(pixels.skyPixels / pixels.area > .01, 'No rendered outdoor sky through the restored window: ' + room);
      results.push({ mobile, input: mobile ? 'touch' : 'mouse', offline: true, floor, room, pose: after, screenshot, ...pixels });
    }
    assert.deepEqual(browser.errors, []);
  } finally { await browser.close(); }
}
const file = path.join(output, 'south-windows-offline-validation.json');
fs.writeFileSync(file, JSON.stringify({ artifact: artifact.pathname, results }, null, 2) + '\n');
console.log(JSON.stringify({ file, results }, null, 2));

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { browserSession } from '../../shared/browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const results = [];
const inspect = `(async () => {
  const { updateWallClocks, wallClock } = await import('/src/models/fixtures/wall-clock.js');
  const { batch } = await import('/scripts/checks/shared/scene-geometry.mjs');
  const THREE = await import('/node_modules/three/build/three.module.js');
  const h = window.__hospital, installed = [];
  h.scene.traverse(object => { if (object.userData.wallClock) installed.push(object); });
  if (installed.length !== 1) throw new Error('Expected one installed wall clock');
  const sample = wallClock(), parent = new THREE.Group(); parent.add(sample); batch(parent);
  const clocks = [...installed, sample];
  const angles = object => ['时针', '分针', '秒针'].map(name => {
    const pivot = object.getObjectByName(name);
    if (!pivot?.children[0]?.userData.keepSeparate) throw new Error('Moving hand was batched away');
    return pivot.rotation.z;
  });
  const close = (actual, expected) => actual.forEach((angle, i) => {
    if (Math.abs(angle - expected[i]) > 1e-8) throw new Error('Clock hand mismatch: ' + JSON.stringify({ actual, expected }));
  });
  const cases = [
    [[0, 0, 0, 0], [0, 0, 0]],
    [[3, 0, 0, 0], [-Math.PI / 2, 0, 0]],
    [[6, 30, 0, 0], [-13 * Math.PI / 12, -Math.PI, 0]],
    [[12, 0, 0, 0], [0, 0, 0]],
    [[23, 59, 59, 500], [-Math.PI * 86399 / 43200, -Math.PI * 7199 / 3600, -Math.PI * 119 / 60]],
  ];
  for (const [time, expected] of cases) {
    updateWallClocks(new Date(2026, 11, 7, ...time));
    clocks.forEach(object => close(angles(object), expected));
  }
  sample.getObjectByName('时针').children[0].geometry.dispose();
  const stopped = angles(sample);
  updateWallClocks(new Date(2026, 11, 7, 3));
  close(angles(sample), stopped);
  // Exercise the application's render loop with system time jumping forward,
  // backwards, and across a hidden-page interval rather than accumulating dt.
  const NativeDate = Date, clock = installed[0];
  let now = new NativeDate(2026, 11, 7, 3).getTime();
  window.Date = class extends NativeDate {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  };
  const frame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  try {
    await frame(); close(angles(clock), [-Math.PI / 2, 0, 0]);
    now = new NativeDate(2026, 11, 7, 6, 30).getTime();
    await frame(); close(angles(clock), [-13 * Math.PI / 12, -Math.PI, 0]);
    now = new NativeDate(2026, 11, 7, 3).getTime();
    await frame(); close(angles(clock), [-Math.PI / 2, 0, 0]);
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    now = new NativeDate(2026, 11, 8, 0).getTime();
    await frame(); close(angles(clock), [-Math.PI / 2, 0, 0]);
    delete document.hidden;
    await frame(); close(angles(clock), [0, 0, 0]);
  } finally { delete document.hidden; window.Date = NativeDate; updateWallClocks(); }
  window.__oldWallClock = clock;
  return { installed: installed.length, fixedTimes: cases.length, batchedHands: 3,
    systemTimeJumps: 2, hiddenPageResync: true, disposedClockStopped: true };
})()`;

for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  try {
    await browser.navigate(new URL('?scene=full', origin).href);
    const full = await browser.evaluate(inspect);
    await browser.navigate(origin);
    const streamed = await browser.evaluate(inspect);
    const rebuild = await browser.evaluate(`(async () => {
      const h = window.__hospital, { updateWallClocks } = await import('/src/models/fixtures/wall-clock.js');
      const old = window.__oldWallClock;
      const angles = object => ['时针', '分针', '秒针'].map(name => object.getObjectByName(name).rotation.z);
      const visits = [];
      for (const floor of [2, 1, 3, 1]) {
        const view = h.built[floor - 1].floor.views[0];
        await h.go(floor, view.x, view.z, view.lookX, view.lookZ);
        const clocks = []; h.scene.traverse(o => { if (o.userData.wallClock) clocks.push(o); });
        if (clocks.length !== (floor === 1 ? 1 : 0)) throw new Error('Streamed clock registration mismatch');
        if (floor === 1) {
          updateWallClocks(new Date(2026, 11, 7, 3));
          const actual = angles(clocks[0]);
          if (Math.abs(actual[0] + Math.PI / 2) > 1e-8 || actual[1] || actual[2]) throw new Error('Rebuilt clock failed to sync');
        }
        visits.push({ floor, clocks: clocks.length });
      }
      const before = angles(old); updateWallClocks(new Date(2026, 11, 7, 6, 30));
      if (JSON.stringify(angles(old)) !== JSON.stringify(before)) throw new Error('Disposed floor clock is still registered');
      delete window.__oldWallClock; updateWallClocks();
      await h.go(1, 46.7, 25.46, 48.31, 25.46, 0, .47);
      return { visits, releasedClockStopped: true };
    })()`);
    await browser.evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))');
    const screenshot = await browser.capture('clock-' + (mobile ? 'mobile' : 'desktop'));
    assert.deepEqual(browser.errors, []);
    results.push({ mobile, full, streamed, rebuild, screenshot, errors: browser.errors });
  } finally { await browser.close(); }
}

const file = path.join(process.env.TEST_ARTIFACTS || path.join(os.tmpdir(), 'opencode'), 'wall-clocks-validation.json');
fs.writeFileSync(file, JSON.stringify(results, null, 2));
console.log(JSON.stringify({ file, results }, null, 2));

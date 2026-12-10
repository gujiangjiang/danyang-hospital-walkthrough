import assert from 'node:assert/strict';
import fs from 'node:fs';
import { browserSession } from '../../shared/browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const write = process.argv.includes('--write-layout');
const layoutFile = new URL('../../../../src/spaces/electrical/layouts.json', import.meta.url);
const browser = await browserSession();
try {
  await browser.navigate(new URL('?scene=full', origin).href);
  const result = await browser.evaluate(`(async () => {
    const electrical = await import('/scripts/checks/spaces/placement/room-electrical-layout.mjs');
    return electrical.${write ? 'generateElectricalLayouts' : 'checkElectricalLayouts'}(window.__hospital);
  })()`);
  assert.deepEqual(browser.errors, []);
  if (write) {
    const missing = Object.entries(result).flatMap(([floor, entry]) => entry.missing.map(issue => ({ floor, ...issue })));
    assert.deepEqual(missing, [], '仍有房间或工位缺少可用的面板位置');
    const rows = values => `[\n      ${values.map(row => JSON.stringify(row)).join(',\n      ')}\n    ]`;
    const sections = Object.entries(result).map(([floor, { layout }]) =>
      `  "${floor}": {\n    "rooms": ${rows(layout.rooms)},\n    "workstations": ${rows(layout.workstations)}\n  }`);
    fs.writeFileSync(layoutFile, `{\n${sections.join(',\n')}\n}\n`);
    console.log('已更新', layoutFile.pathname);
  } else {
    await browser.navigate(origin);
    const streamed = await browser.evaluate(`(async () => {
      const h = window.__hospital, results = [];
      for (const [id, name] of [[1,'急诊妇科'], [2,'急诊值班室'], [3,'医生办公室'], [1,'急诊妇科']]) {
        const world = h.built[id - 1], view = world.floor.views.find(v => v.name === name);
        if (!view || !await h.go(id, view.x, view.z, view.lookX, view.lookZ, world.floor.y, view.pitch)) throw Error('观察点未到达：' + name);
        let plates = 0, stations = 0;
        world.detailRoot.traverse(o => {
          if (o.userData.electricalMount && Math.hypot(o.position.x - view.x, o.position.z - view.z) < 8) {
            plates += Number(Boolean(o.userData.electricalMount.room));
            stations += Number(Boolean(o.userData.electricalMount.desk));
          }
        });
        if (!plates || !stations || !world.collision.clear(h.player.position.x, h.player.position.z)) throw Error('观察点缺少面板或无法通行：' + name);
        results.push({ floor: id, name, plates, stations });
      }
      return results;
    })()`);
    assert.deepEqual(browser.errors, []);
    console.log(JSON.stringify({ full: result, streamed }, null, 2));
  }
} finally { await browser.close(); }

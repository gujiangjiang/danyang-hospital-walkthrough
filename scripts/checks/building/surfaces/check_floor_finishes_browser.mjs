import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { browserSession } from '../../shared/browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const quick = process.env.FLOOR_FINISH_QUICK === '1';
const results = [];
const scenarios = [{ mobile: false, streaming: false }, ...(quick ? [] : [{ mobile: true, streaming: true }])];
for (const { mobile, streaming } of scenarios) {
  const browser = await browserSession({ mobile });
  try {
    await browser.navigate(streaming ? origin : new URL('?scene=full', origin).href);
    const floors = await browser.evaluate(`(async () => {
      const h = window.__hospital, THREE = await import('/node_modules/three/build/three.module.js');
      const { checkFloorFinishes } = await import('/scripts/checks/building/surfaces/check_floor_finishes.mjs');
      const floors = [];
      for (const world of h.built.slice(0, 3)) {
        const view = world.floor.views[0];
        await h.go(world.floor.id, view.x, view.z, view.lookX, view.lookZ);
        floors.push(checkFloorFinishes(world, THREE));
      }
      return floors;
    })()`);
    results.push({ mobile, streaming, floors });
    assert.deepEqual(browser.errors, []);
  } finally { await browser.close(); }
}
const output = process.env.TEST_ARTIFACTS || path.join(os.tmpdir(), 'opencode');
fs.writeFileSync(path.join(output, 'floor-finishes.json'), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results.map(result => ({ ...result, floors: result.floors.map(({ inventory, ...floor }) => floor) }))));
if (!process.env.FLOOR_FINISH_DIAGNOSTIC) for (const result of results) for (const floor of result.floors) {
  assert.deepEqual(floor.issues, [], '地面饰面存在漏铺、重叠或材质越界');
  assert(floor.regions > 20 && floor.edgeSamples > 500, '地面边缘覆盖不足');
}

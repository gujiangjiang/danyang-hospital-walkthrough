import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { browserSession } from './browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const part = process.env.WARD_CHECK || 'all';
const results = [];
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  try {
    await browser.navigate(new URL('?scene=full', origin).href);
    const checks = await browser.evaluate(`(async()=>{
      const {checkWardHeadwalls,checkWardScreens}=await import('/scripts/check_ward_systems.mjs');
      return { ...(${JSON.stringify(part)}!=='screens'?{headwalls:await checkWardHeadwalls(window.__hospital)}:{}),
        ...(${JSON.stringify(part)}!=='headwalls'?{screens:await checkWardScreens(window.__hospital)}:{}) };
    })()`);
    assert.deepEqual(browser.errors, []);
    results.push({ mobile, browser: browser.version.product, ...checks, errors: browser.errors });
  } finally { await browser.close(); }
}
const file = path.join(process.env.TEST_ARTIFACTS || '/private/var/folders/f6/68swls3962d8nbm00f99lz4c0000gn/T/opencode', `ward-${part}-validation.json`);
fs.writeFileSync(file, JSON.stringify(results, null, 2) + '\n');
console.log(JSON.stringify({ file, results }, null, 2));

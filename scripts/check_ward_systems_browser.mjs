import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { browserSession } from './browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const results = [];
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  try {
    await browser.navigate(new URL('?scene=full', origin).href);
    const headwalls = await browser.evaluate(`(async()=>{
      const {checkWardHeadwalls}=await import('/scripts/check_ward_systems.mjs');
      return checkWardHeadwalls(window.__hospital);
    })()`);
    assert.deepEqual(browser.errors, []);
    results.push({ mobile, browser: browser.version.product, headwalls, errors: browser.errors });
  } finally { await browser.close(); }
}
const file = path.join(process.env.TEST_ARTIFACTS || '/private/var/folders/f6/68swls3962d8nbm00f99lz4c0000gn/T/opencode', 'ward-headwalls-validation.json');
fs.writeFileSync(file, JSON.stringify(results, null, 2) + '\n');
console.log(JSON.stringify({ file, results }, null, 2));

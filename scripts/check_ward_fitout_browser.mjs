import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { browserSession } from './browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const part = process.env.FITOUT_CHECK || 'storage';
const results = [];
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  try {
    await browser.navigate(new URL('?scene=full', origin).href);
    const result = await browser.evaluate(`(async()=>{
      const checks=await import('/scripts/check_ward_fitout.mjs'),h=window.__hospital;
      return ${JSON.stringify(part)}==='storage'?{storage:await checks.checkWardStorage(h)}:
        {bathrooms:await checks.checkWardBathrooms(h)};
    })()`);
    assert.deepEqual(browser.errors, []);
    results.push({ mobile, ...result, errors: browser.errors });
  } finally { await browser.close(); }
}
const output = process.env.TEST_ARTIFACTS;
const sha256 = createHash('sha256').update(fs.readFileSync(new URL('../dist/index.html', import.meta.url))).digest('hex');
const file = path.join(output, `ward-fitout-${part}.json`);
fs.writeFileSync(file, JSON.stringify({ sha256, results }, null, 2) + '\n');
console.log(JSON.stringify({ file, sha256, results }, null, 2));

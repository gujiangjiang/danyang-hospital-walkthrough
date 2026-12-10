import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { browserSession } from '../../shared/browser-session.mjs';

const results = [];
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  try {
    for (const streaming of [false, true]) {
      await browser.navigate(new URL(streaming ? '' : '?scene=full', process.env.TEST_URL || 'http://127.0.0.1:5196/').href);
      const result = await browser.evaluate(`(async () => {
        const h = window.__hospital, T = await import('/node_modules/three/build/three.module.js');
        const { checkGynecologyPrivacy } = await import('/scripts/checks/spaces/clinics/check_clinic_privacy.mjs');
        const { checkCurtainMotion } = await import('/scripts/checks/spaces/placement/check_curtain_motion.mjs');
        const assert = (ok, message) => { if (!ok) throw Error(message); };
        await h.go(1, 4.24, 11.53, 2.86, 9.95);
        if (h.stream) await h.stream.prepare(1, { x: 4.24, z: 11.53 }, { overview: true });
        const privacy = checkGynecologyPrivacy(h, T);
        const motion = h.stream ? null : checkCurtainMotion(h);
        let restored = false;
        if (h.stream) {
          const world = h.built[0];
          const curtains = () => world.exhibits.filter(e => e.curtain?.name.startsWith('急诊妇科 ·'));
          const action = curtains()[0];
          action.activate(); action.updateCurtain(1);
          assert(!action.curtain.userData.control.state.closed, '单幅围帘须可整体拉开');
          h.stream.releaseShell(world);
          await h.go(1, 4.24, 11.53, 2.86, 9.95);
          assert(curtains().length === 1 && !curtains()[0].curtain.userData.control.state.closed,
            '按需重建须保留唯一围帘及开合状态');
          curtains()[0].activate(); curtains()[0].updateCurtain(1);
          checkGynecologyPrivacy(h, T);
          restored = true;
        }
        return { privacy, motion, restored };
      })()`);
      results.push({ mobile, streaming, ...result });
    }
    assert.deepEqual(browser.errors, []);
  } finally { await browser.close(); }
}
fs.writeFileSync(path.join(process.env.TEST_ARTIFACTS || path.join(os.tmpdir(), 'opencode'), 'clinic-curtains.json'), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results));

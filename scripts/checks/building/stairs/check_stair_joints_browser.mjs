import assert from 'node:assert/strict';
import { browserSession } from '../../shared/browser-session.mjs';

const browser = await browserSession();
try {
  await browser.navigate(new URL('?scene=full', process.env.TEST_URL || 'http://127.0.0.1:5196/').href);
  const result = await browser.evaluate(`(async () => {
    const h = window.__hospital, THREE = await import('/node_modules/three/build/three.module.js');
    const stairs = await fetch('/src/data/config/stairs.json').then(r => r.json());
    const { checkFlightWallJoints, checkStairSoffits } = await import('/scripts/checks/building/stairs/check_stair_details.mjs');
    const { checkStairTravel } = await import('/scripts/checks/building/stairs/check_stair_travel.mjs');
    return { joints: checkFlightWallJoints(h, THREE, stairs), soffits: checkStairSoffits(h, THREE, stairs),
      travel: checkStairTravel(h, THREE, stairs) };
  })()`);
  assert.deepEqual(browser.errors, []);
  console.log(JSON.stringify(result));
} finally { await browser.close(); }

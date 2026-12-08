import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { browserSession } from '../../shared/browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const browser = await browserSession();
try {
  await browser.navigate(`${origin}?scene=full`);
  const result = await browser.evaluate(`(async () => {
    const { checkCeilings } = await import('/scripts/checks/building/ceilings/check_ceiling_geometry.mjs');
    return checkCeilings(window.__hospital);
  })()`);
  console.log(JSON.stringify(result, null, 2));
  assert.deepEqual(result.collisions, [], 'Suspended equipment or masonry intrudes into a ceiling fitting');
  const clinical = await browser.evaluate(`(async () => {
    const h = window.__hospital, THREE = await import('/node_modules/three/build/three.module.js');
    const { checkClinicalShell } = await import('/scripts/checks/spaces/clinical/check_clinical_shell.mjs');
    const { checkOperatingRoom } = await import('/scripts/checks/spaces/clinical/check_operating_room.mjs');
    const { checkDsaSuite, checkDsaFittings } = await import('/scripts/checks/spaces/clinical/check_dsa_suite.mjs');
    const { checkLobbyDetails } = await import('/scripts/checks/spaces/public/check_lobby_details.mjs');
    const shell = checkClinicalShell(h, THREE), operating = checkOperatingRoom(h, THREE);
    const dsa = checkDsaSuite(h, THREE), fittings = checkDsaFittings(h, THREE);
    const lobby = checkLobbyDetails(h, THREE, await import('/scripts/checks/shared/scene-geometry.mjs'));
    return { shell, operating, dsa, fittings, lobby };
  })()`);
  console.log(JSON.stringify({ clinical }, null, 2));
  assert.deepEqual(browser.errors, []);
  fs.writeFileSync(path.join(browser.output, 'ceiling-geometry-validation.json'), JSON.stringify({ ...result, clinical }, null, 2));
} finally { await browser.close(); }

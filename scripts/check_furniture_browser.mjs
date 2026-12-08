import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { browserSession } from './browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const browser = await browserSession();
try {
  await browser.navigate(origin);
  const grounding = await browser.evaluate(`(async()=>{
    const THREE=await import('/node_modules/three/build/three.module.js');
    const {checkFurnitureGrounding}=await import('/scripts/check_furniture_grounding.mjs');
    return checkFurnitureGrounding(THREE);
  })()`);
  await browser.navigate(new URL('?scene=full', origin).href);
  const suites = await browser.evaluate(`(async()=>{
    const h=window.__hospital,THREE=await import('/node_modules/three/build/three.module.js');
    const geometry=await import('/scripts/checks/shared/scene-geometry.mjs'),stairs=await fetch('/src/data/config/stairs.json').then(r=>r.json());
    const load=async name=>import('/scripts/check_'+name+'.mjs');
    const {checkCareSpaces}=await load('care_spaces'),{checkClinicRoutes}=await load('clinic_routes');
    const {checkDutyLayouts}=await load('duty_layouts'),{checkEquipmentRooms}=await load('equipment_rooms');
    const {checkScrubStations}=await load('scrub_stations'),{checkPrivateRestrooms}=await load('private_restrooms');
    const {checkServiceRooms}=await load('service_rooms'),{checkUltrasoundRest}=await load('ultrasound_rest');
    const {checkReceptionFurniture}=await load('reception_furniture');
    const {checkWindowAssemblies}=await load('window_assemblies'),{checkColumnCladding}=await load('surfaces');
    const {updateEquipmentRooms}=await import('/src/render/screens/network-leds.js');
    const json=async file=>fetch(file).then(r=>r.json());
    return {
      care:checkCareSpaces(h,THREE),clinics:checkClinicRoutes(h,geometry),
      duty:checkDutyLayouts(h,THREE,await json('/src/spaces/staff/duty-layouts.json'),geometry.inPolygon),
      equipment:checkEquipmentRooms(h,THREE,geometry.inPolygon,updateEquipmentRooms),
      scrub:checkScrubStations(h,THREE),
      privateRestrooms:checkPrivateRestrooms(h,THREE,await json('/src/spaces/restrooms/private-layouts.json'),geometry.inPolygon),
      service:checkServiceRooms(h,THREE,await json('/src/spaces/service/support/layouts.json'),geometry.inPolygon),
      ultrasoundRest:checkUltrasoundRest(h,THREE),windows:checkWindowAssemblies(h,THREE),
      reception:checkReceptionFurniture(h,THREE),
      columns:checkColumnCladding(h,THREE,geometry.wallContinuity,stairs),
    };
  })()`);
  const screenshots = [];
  for (const [name, pose] of Object.entries({
    lab: [2, 40.7, 4.2, 39, 2.66, 4.5, -.48],
    pharmacy: [1, 3.7, 6.8, 2.36, 8.22, 0, -.32],
    bed: [1, 4.77, 14.79, 3.27, 12.73, 0, -.32],
    meeting: [2, 35.94, 21.77, 43.6, 20, 4.5, -.12],
    east: [1, 47.2, 26.4, 48.8, 25.2, 0, .68],
    west: [1, 36.3, 27, 34.8, 25.2, 0, .68],
  })) {
    await browser.evaluate(`window.__hospital.go(...${JSON.stringify(pose)})`);
    await browser.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
    screenshots.push(await browser.capture('furniture-' + name));
  }
  assert.deepEqual(browser.errors, []);
  const result = { grounding, suites, screenshots, errors: browser.errors };
  fs.writeFileSync(path.join(browser.output, 'furniture-results.json'), JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result));
} finally { await browser.close(); }

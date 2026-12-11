import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { browserSession } from '../../shared/browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const views = {
  facade: [1, 31, 50, 15, 31, -.35, .26],
  ramp: [1, 46.8, 49.5, 41, 43, -.35, -.32],
  stairs: [1, 2.5, 2.35, 2.5, -.9, .02, -.38],
  triangleShaft: [3, 55.75, 12.13, 55.317, 12.264, 9, -.68],
};
const results = [];
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  try {
    await browser.navigate(new URL('?scene=full', origin).href);
    const checks = await browser.evaluate(`(async()=>{
      const h=window.__hospital,THREE=await import('/node_modules/three/build/three.module.js');
      const {contactLighting}=await import('/src/render/environment/contact-lighting.js');
      const {polygonEdges,inPolygon}=await import('/scripts/checks/shared/scene-geometry.mjs');
      const {checkPlanarLighting,checkTriangleShaftLighting,checkOutdoorJoints,checkFacadeCoverage,checkShortFacadeFaces}=await import('/scripts/checks/building/surfaces/check_render_stability.mjs');
      const {checkPharmacyAccess,checkEntranceLink}=await import('/scripts/checks/building/exterior/check_outdoor.mjs');
      return {planar:${mobile} ? null : checkPlanarLighting(h,THREE,contactLighting),
        triangleShaft:await checkTriangleShaftLighting(h,THREE),
        mobileDirect:${mobile} ? !h.lightingRenderer.ao : null,
        shortFaces:checkShortFacadeFaces(h,THREE,polygonEdges,inPolygon),
        coverage:checkFacadeCoverage(h,THREE),joints:checkOutdoorJoints(h,THREE),
        pharmacy:checkPharmacyAccess(h,THREE),entrances:checkEntranceLink(h,THREE)};
    })()`);
    if (mobile) assert.equal(checks.mobileDirect, true);
    const screenshots = [];
    for (const [name, pose] of Object.entries(views)) {
      await browser.evaluate(`window.__hospital.go(...${JSON.stringify(pose)})`);
      await browser.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
      screenshots.push(await browser.capture(`render-${mobile ? 'mobile' : 'desktop'}-${name}`));
    }
    await browser.navigate(origin);
    const streaming = await browser.evaluate(`(async()=>{
      const h=window.__hospital,THREE=await import('/node_modules/three/build/three.module.js');
      const {polygonEdges,inPolygon}=await import('/scripts/checks/shared/scene-geometry.mjs');
      const {checkFacadeCoverage,checkShortFacadeFaces,checkTriangleShaftLighting}=await import('/scripts/checks/building/surfaces/check_render_stability.mjs');
      const result=[{triangleShaft:await checkTriangleShaftLighting(h,THREE)}];
      for(const floor of [1,2,3,1]){
        const view=h.built[floor-1].floor.views[0];
        await h.go(floor,view.x,view.z,view.lookX,view.lookZ);
        result.push({floor,coverage:checkFacadeCoverage(h,THREE),
          shortFaces:checkShortFacadeFaces(h,THREE,polygonEdges,inPolygon)});
      }
      return result;
    })()`);
    assert.deepEqual(browser.errors, []);
    results.push({ mobile, browser: browser.version.product, checks, streaming, screenshots, errors: browser.errors });
  } finally { await browser.close(); }
}
const file = path.join(process.env.TEST_ARTIFACTS || path.join(os.tmpdir(), 'opencode'), 'render-stability-validation.json');
fs.writeFileSync(file, JSON.stringify(results, null, 2));
console.log(JSON.stringify({ file, results }, null, 2));

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { browserSession } from '../../shared/browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const views = {
  pharmacy: [1, 8.01464, 8.94447, 7.47518, 8.10246, 0, -.9046],
  restrooms: [1, 41.1, 6.95, 41.1, 8.15, 0, -.62],
  ecg: [1, 7.65, 13.5, 7.65, 14.65, 0, -.82],
};
const results = [];
let output;
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  output = browser.output;
  try {
    for (const streaming of [false, true]) {
      await browser.navigate(new URL(streaming ? '' : '?scene=full', origin).href);
      const headers = await browser.evaluate(`(async()=>{
        const T=await import('/node_modules/three/build/three.module.js');
        const {checkTransportDoorSurfaces}=await import('/scripts/checks/building/stairs/check_transport_components.mjs');
        return checkTransportDoorSurfaces(__hospital,T);
      })()`);
      const screenshots = [];
      for (const [name, pose] of Object.entries(views)) {
        await browser.evaluate(`__hospital.go(...${JSON.stringify(pose)})`);
        const floor = await browser.evaluate(`(async()=>{
          const h=__hospital,T=await import('/node_modules/three/build/three.module.js');
          const {MAT}=await import('/src/render/materials/palette.js');
          await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
          h.scene.updateMatrixWorld(true);
          const meshes=[];h.scene.traverseVisible(o=>{if(o.isMesh&&!o.material.transparent)meshes.push(o)});
          return [[7.25,8.1],[7.25,14.4],[40.115,8.13],[42.414,8.13]].map(([x,z])=>{
            const hits=new T.Raycaster(new T.Vector3(x,.1,z),new T.Vector3(0,-1,0),0,.15).intersectObjects(meshes,false);
            if(hits.length!==1||hits[0].object.material!==MAT.terrazzo)
              throw Error('一层地面存在重复实体面 '+JSON.stringify({x,z,hits:hits.map(hit=>({y:hit.point.y,name:hit.object.parent.parent?.name}))}));
            return {x,z,y:hits[0].point.y};
          });
        })()`);
        screenshots.push({ name, floor, file: await browser.capture(`floor-strips-${mobile ? 'touch' : 'desktop'}-${streaming ? 'stream' : 'full'}-${name}`) });
      }
      results.push({ mobile, streaming, headers, screenshots });
    }
    assert.deepEqual(browser.errors, []);
  } finally { await browser.close(); }
}
const file = path.join(output, 'transport-door-surfaces-validation.json');
fs.writeFileSync(file, JSON.stringify(results, null, 2) + '\n');
console.log(JSON.stringify({ file, results }));

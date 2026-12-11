import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { browserSession } from '../../shared/browser-session.mjs';
import { checkTriageWindowBand } from './check_emergency_facade_browser.mjs';

export function checkTriageSurroundCorners(h, T) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const result = { corners: 0, cornerRays: 0, obliqueRays: 0, joinRays: 0,
    profileRays: 0, glassClearances: 0, storeyJoinRays: 0 };
  const meshes = [], n = Math.SQRT1_2, half = Math.hypot(1.272, 1.272) / 2;
  h.scene.updateMatrixWorld(true);
  for (const world of h.built) world.group.traverseVisible(o => { if (o.isMesh) meshes.push(o); });
  const point = (along, y, depth) => new T.Vector3(26.274 + (along + depth) * n,
    y, 42.422 + (-along + depth) * n);
  const normal = new T.Vector3(n, 0, n);
  const cast = (along, y) => new T.Raycaster(point(along, y, .8), normal.clone().negate(), 0, 1)
    .intersectObjects(meshes, false);
  const depth = hit => ((hit.point.x - 26.274) + (hit.point.z - 42.422)) * n;
  const stone = (hits, expected, label) => {
    const hit = hits[0];
    assert(hit?.object.material.name === '外立面大理石' && Math.abs(depth(hit) - expected) < .001,
      'Stone corner must match the depth of its two arms: ' + JSON.stringify({ label, expected,
        actual: hit && depth(hit), material: hit?.object.material.name }));
    assert(hits.filter(other => Math.abs(other.distance - hit.distance) < .0001).length === 1,
      'Overlapping visible stone faces at corner: ' + label);
  };
  // Approved three-ring outline, observed on the finished, batched facade.
  // Sample the corner surface, both arms and either side of their junction;
  // a bounding-box-only check would also accept the old floating jamb ends.
  const layers = [[.028, .068, .31], [.068, .118, .26], [.118, .168, .21]];
  for (const [level, vertical] of [[1.10, -1], [12.00, 1]]) for (const side of [-1, 1]) {
    result.corners++;
    for (const [index, [near, far, projection]] of layers.entries()) {
      const mid = (near + far) / 2;
      for (const fx of [.23, .51, .79]) for (const fy of [.17, .47, .83]) {
        const along = side * (half + near + (far - near) * fx);
        const y = level + vertical * (near + (far - near) * fy);
        stone(cast(along, y), projection, [level, side, index, fx, fy]);
        result.cornerRays++;
      }
      for (const delta of [-.0005, .0005]) {
        stone(cast(side * (half + mid), level + vertical * (near + delta)), projection,
          [level, side, index, 'jamb joint', delta]);
        stone(cast(side * (half - .08), level + vertical * mid), projection,
          [level, side, index, 'horizontal arm']);
        result.joinRays += 2;
      }
      const target = point(side * (half + mid), level + vertical * mid, projection);
      const offset = new T.Vector3((.4 + side * .12) * n, vertical * .12,
        (.4 - side * .12) * n);
      const hits = new T.Raycaster(target.clone().add(offset), offset.clone().negate().normalize(), 0, .6)
        .intersectObjects(meshes, false);
      stone(hits, projection, [level, side, index, 'oblique']);
      result.obliqueRays++;
      const next = cast(side * (half + mid), level + vertical * (far + .007))[0];
      assert(next && depth(next) < projection - .035,
        'A jamb tail or head block projects past its own ring: ' + [level, side, index]);
      result.profileRays++;
    }
    const glass = cast(side * (half - .035), level - vertical * .07)[0];
    assert(glass?.object.userData.architecturalGlass?.kind === 'curtain-wall',
      'Corner stone intrudes into the original glass: ' + [level, side]);
    result.glassClearances++;
  }
  for (const y of [4.499, 4.501, 8.999, 9.001]) for (const side of [-1, 1]) {
    for (const [near, far, projection] of layers) {
      stone(cast(side * (half + (near + far) / 2), y), projection, [y, side, 'storey joint']);
      result.storeyJoinRays++;
    }
  }
  return result;
}

async function main() {
  const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
  const results = [];
  for (const mobile of [false, true]) {
    const browser = await browserSession({ mobile });
    try {
      for (const full of [true, false]) {
        await browser.navigate(new URL(full ? '?scene=full' : '', origin).href);
        const result = await browser.evaluate(`(async()=>{
          const h=window.__hospital,T=await import('/node_modules/three/build/three.module.js');
          return {corners:(${checkTriageSurroundCorners})(h,T),
            band:(${checkTriageWindowBand})(h,T)};
        })()`);
        const screenshots = [];
        const views = {
          'lower-right': [1, 28.22, 42.44, 26.965, 41.784, 0, -.22],
          overall: [1, 32.6, 49.0, 26.27, 42.43, 0, .36],
          ...(mobile || !full ? {} : {
            'lower-left': [1, 26.55, 44.11, 25.638, 43.0, 0, -.22],
            'upper-right': [3, 28.22, 42.44, 26.965, 41.784, 10.0, .18],
          }),
        };
        for (const [name, pose] of Object.entries(views)) {
          await browser.evaluate(`window.__hospital.go(...${JSON.stringify(pose)})`);
          await browser.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
          screenshots.push(await browser.capture(`triage-corners-${mobile ? 'touch' : 'desktop'}-${full ? 'full' : 'streamed'}-${name}`));
        }
        const active = full ? null : await browser.evaluate(`(async()=>{
          const h=window.__hospital,T=await import('/node_modules/three/build/three.module.js');
          const checks=[];
          for(const id of [3,1]){
            const v=h.built[id-1].floor.views[0];
            if(!await h.go(id,v.x,v.z,v.lookX,v.lookZ))throw Error('Floor failed to load: '+id);
            checks.push((${checkTriageSurroundCorners})(h,T));
          }
          return checks;
        })()`);
        assert.deepEqual(browser.errors, []);
        results.push({ mobile, full, ...result, active, screenshots, errors: browser.errors });
      }
    } finally { await browser.close(); }
  }
  const output = process.env.TEST_ARTIFACTS || path.join(process.env.TMPDIR, 'opencode');
  const file = path.join(output, 'triage-surround-corners-validation.json');
  fs.writeFileSync(file, JSON.stringify(results, null, 2) + '\n');
  console.log(JSON.stringify({ file, results }, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === new URL(import.meta.url).pathname) await main();

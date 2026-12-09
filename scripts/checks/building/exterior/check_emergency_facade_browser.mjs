import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { browserSession } from '../../shared/browser-session.mjs';

export function checkWindowSurrounds(h, T, inPolygon, windowProfile) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const result = { floors: 0, windows: 0, sillRays: 0, headRays: 0, joinedRays: 0 };
  h.scene.updateMatrixWorld(true);
  for (const world of h.built) {
    const floor = world.floor, meshes = [];
    world.group.traverseVisible(o => { if (o.isMesh) meshes.push(o); });
    const cast = (x, y, z, nx, nz) => new T.Raycaster(new T.Vector3(x + nx, floor.y + y, z + nz),
      new T.Vector3(-nx, 0, -nz), 0, 1.05).intersectObjects(meshes, false)[0];
    for (const w of floor.windows.filter(w => w.outside)) {
      const { edge, low, high } = windowProfile(floor, w);
      const n = [-edge.dz, edge.dx];
      const positive = inPolygon(floor.facade, edge.x + n[0] * .65, edge.z + n[1] * .65);
      const negative = inPolygon(floor.facade, edge.x - n[0] * .65, edge.z - n[1] * .65);
      if (positive === negative) continue;
      const sign = positive ? -1 : 1, nx = n[0] * sign, nz = n[1] * sign;
      for (const fraction of [.27, .73]) {
        const x = w.a[0] + (w.b[0] - w.a[0]) * fraction;
        const z = w.a[1] + (w.b[1] - w.a[1]) * fraction;
        for (const [y, kind] of [[low - .045, 'sill'], [high + .065, 'head']]) {
          if (kind === 'sill' && low < .3) continue;
          const hit = cast(x, y, z, nx, nz);
          const projection = hit && (hit.point.x - x) * nx + (hit.point.z - z) * nz - w.depth / 2;
          assert(hit?.object.material.name === '外立面大理石' && Math.abs(projection - .19) < .015,
            'Exterior stone moulding missing or facing indoors: ' + JSON.stringify([floor.id, w.a, w.b, kind, projection]));
          result[kind + 'Rays']++;
        }
      }
      result.windows++;
    }
    // The 400 mm south structural pier separates the glass, but the two
    // photographed stone ledges must continue across it without a gap.
    if (floor.id === 2) for (const y of [.815, 2.585]) {
      const hit = cast(14.40, y, 43.80, 0, 1);
      assert(hit && hit.point.z > 44.09, 'South window moulding stops at the structural pier');
      result.joinedRays++;
    }
    result.floors++;
  }
  assert(result.windows > 120 && result.sillRays > 200 && result.headRays > 240, 'Exterior window coverage too small');
  return result;
}

async function main() {
  const results = [], origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
  for (const mobile of [false, true]) {
    const browser = await browserSession({ mobile });
    try {
      for (const full of [true, false]) {
        await browser.navigate(new URL(full ? '?scene=full' : '', origin).href);
        const result = await browser.evaluate(`(async()=>{
          const h=window.__hospital,T=await import('/node_modules/three/build/three.module.js');
          const {inPolygon}=await import('/src/scene/spatial/polygons.js');
          const {windowProfile}=await import('/src/building/openings/window-assemblies.js');
          return (${checkWindowSurrounds.toString()})(h,T,inPolygon,windowProfile);
        })()`);
        await browser.evaluate(`window.__hospital.go(1,42,51.7,12,42,-.35,.36)`);
        await browser.evaluate('window.__hospital.player.moveTo(27,53,-.35,12,42,.36)');
        await browser.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
        const screenshot = await browser.capture(`emergency-${mobile ? 'touch' : 'desktop'}-${full ? 'full' : 'streamed'}`);
        assert.deepEqual(browser.errors, []);
        results.push({ mobile, full, ...result, screenshot, errors: browser.errors });
      }
    } finally { await browser.close(); }
  }
  const output = process.env.TEST_ARTIFACTS || path.join(process.env.TMPDIR, 'opencode');
  const file = path.join(output, 'emergency-facade-validation.json');
  fs.writeFileSync(file, JSON.stringify(results, null, 2));
  console.log(JSON.stringify({ file, results }, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === new URL(import.meta.url).pathname) await main();

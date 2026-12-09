import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { browserSession } from '../../shared/browser-session.mjs';

export function checkRestoredWindows(h, T, id, source) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const world = h.built[id - 1], meshes = [];
  h.scene.updateMatrixWorld(true);
  world.group.traverseVisible(o => { if (o.isMesh) meshes.push(o); });
  const windows = world.floor.windows.filter(w => w.evidence?.some(s =>
    s.includes('原始四线外窗框') || s.includes('连续斜回折')));
  let rays = 0, collisions = 0, protectedRays = 0;
  for (const w of windows) {
    const [a, b] = [w.a, w.b], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nx = -(b[1] - a[1]) / length, nz = (b[0] - a[0]) / length;
    const divisions = Math.max(1, Math.ceil(length / (w.type === 'glass' ? 1.38 : 1.30)));
    for (let i = 0; i < divisions; i++) for (const fraction of [.25, .5, .75]) {
      const t = (i + fraction) / divisions;
      const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
      for (const y of [1.65, 2.1]) for (const side of [-1, 1]) {
        // Include the full measured envelope plus encoding precision. Original
        // cross-wall ends sit 4 mm behind its inner face, outside the pane.
        const distance = w.depth / 2 + .002 + (w.radiationProtection ? .08 : 0);
        const hits = new T.Raycaster(new T.Vector3(x + nx * distance * side, world.floor.y + y, z + nz * distance * side),
          new T.Vector3(-nx * side, 0, -nz * side), 0, distance * 2).intersectObjects(meshes, false);
        const context = JSON.stringify([id, w.a, w.b, t, y, side]);
        assert(hits.some(hit => hit.object.userData.architecturalGlass), 'CAD pane missing from visible scene: ' + context);
        const opaque = hits.filter(hit => !hit.object.material.transparent);
        for (const hit of opaque) {
          const closure = source.radiationClosures.find(r => r.floor === id
            && hit.point.x >= r.bounds[0] - .003 && hit.point.x <= r.bounds[2] + .003
            && hit.point.z >= r.bounds[1] - .003 && hit.point.z <= r.bounds[3] + .003);
          assert(closure, 'Opaque backing across CAD pane: ' + context);
        }
        if (opaque.length) protectedRays++;
        rays++;
      }
    }
    const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2;
    assert(!world.collision.clear(x, z, .02, false), 'Fixed glazing lost its walking collision: ' + id);
    collisions++;
  }
  assert(windows.length === [3, 6, 6][id - 1], 'Reviewed exterior frame inventory changed: ' + id);
  return { floor: id, windows: windows.length, rays, collisions, protectedRays };
}

async function main() {
  const results = [];
  let output;
  for (const mobile of [false, true]) {
    const browser = await browserSession({ mobile });
    output = browser.output;
    try {
      await browser.navigate('http://127.0.0.1:5196/?scene=full');
      const full = await browser.evaluate(`(async () => {
        const h = window.__hospital, T = await import('/node_modules/three/build/three.module.js');
        const { checkAllGlazing, checkExteriorGlazing } = await import('/scripts/checks/building/openings/check_glazing_audit.mjs');
        const { checkWindowAssemblies } = await import('/scripts/checks/building/openings/check_window_assemblies.mjs');
        const source = await fetch('/docs/building/openings/glazing/glazing-audit/retained-junctions.json').then(r => r.json());
        return { all: checkAllGlazing(h, T, source), exterior: checkExteriorGlazing(h, T, source),
          assemblies: checkWindowAssemblies(h, T),
          restored: [1,2,3].map(id => (${checkRestoredWindows.toString()})(h,T,id,source)) };
      })()`);
      await browser.navigate('http://127.0.0.1:5196/');
      const streamed = await browser.evaluate(`(async () => {
        const h = window.__hospital, T = await import('/node_modules/three/build/three.module.js');
        const source = await fetch('/docs/building/openings/glazing/glazing-audit/retained-junctions.json').then(r => r.json());
        const results = [];
        for (const pose of [[1, 11.5, 42, 11.5, 44, 0, 0], [2, 2.6, 38.2, 2.6, 40, 4.5, 0],
                            [3, 10.6, 38.1, 10.6, 40, 9, 0]]) {
          if (!await h.go(...pose)) throw new Error('Window destination failed: ' + pose);
          results.push((${checkRestoredWindows.toString()})(h,T,pose[0],source));
        }
        return results;
      })()`);
      assert.deepEqual(streamed, full.restored);
      assert.deepEqual(browser.errors, []);
      results.push({ mobile, full, streamed });
    } finally { await browser.close(); }
  }
  const file = path.join(output, 'south-windows-validation.json');
  fs.writeFileSync(file, JSON.stringify(results, null, 2));
  console.log(JSON.stringify({ file, results }, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === new URL(import.meta.url).pathname) await main();

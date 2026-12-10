import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { browserSession } from '../../shared/browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const results = [];
for (const mobile of process.env.COUNTER_QUICK ? [false] : [false, true]) {
  const browser = await browserSession({ mobile });
  try {
    await browser.navigate(mobile ? origin : new URL('?scene=full', origin).href);
    const counters = await browser.evaluate(`(async () => {
      const h = window.__hospital, T = await import('/node_modules/three/build/three.module.js');
      const { span } = await import('/src/scene/spatial/polygons.js');
      const { MAT } = await import('/src/render/materials/palette.js');
      const { finish } = await import('/src/render/materials/finishes.js');
      const result = [];
      for (const world of h.built.slice(0, 3)) {
        const floor = world.floor, windows = floor.windows.filter(w => ['cashier', 'pharmacy', 'sampling'].includes(w.type));
        if (!windows.length) continue;
        const view = floor.views[0]; await h.go(floor.id, view.x, view.z, view.lookX, view.lookZ);
        h.scene.updateMatrixWorld(true);
        for (const window of windows) {
          const edge = span(window.a, window.b), issues = [], recess = [], heights = [.02, .09, .16, .35, .65];
          const count = Math.ceil(edge.length / .015);
          const positions = Array.from({ length: count }, (_, i) =>
            -.5 * edge.length + .003 + i * (edge.length - .006) / (count - 1));
          let samples = 0;
          const sample = (along, y, slope = 0, all = false, side = 1) => {
            const z = .65 * side, x = along - slope * z;
            const origin = new T.Vector3(edge.x + edge.dx * x - edge.dz * z, floor.y + y, edge.z + edge.dz * x + edge.dx * z);
            const direction = new T.Vector3(edge.dx * slope + edge.dz, 0, edge.dz * slope - edge.dx).normalize().multiplyScalar(side);
            const hits = new T.Raycaster(origin, direction, 0, 1.25).intersectObject(world.group, true)
              .filter(hit => opaque.has(hit.object.material));
            return all ? hits : hits[0];
          };
          const opaque = new Set([MAT.wall, finish.panel, finish.skirting, finish.frame, finish.doorFrame]);
          for (const along of positions) for (const y of heights) {
            const hit = sample(along, y); samples++;
            if (!hit || !opaque.has(hit.object.material)) issues.push({ kind: 'counter-through-gap', along, y });
          }
          // Oblique sightlines cover the cabinet-to-wall returns and the step
          // between the two cashier heights, including the recessed low bay.
          for (const end of [-edge.length / 2, 0, edge.length / 2])
            for (const inset of [-.012, -.004, .004, .012]) for (const y of heights) for (const slope of [-.35, .35]) {
              const hit = sample(end + inset, y, slope); samples++;
              if (!hit || !opaque.has(hit.object.material)) issues.push({ kind: 'oblique-through-gap', along: end + inset, y, slope });
            }
          let skirtingSamples = 0;
          for (const along of positions.filter(x => Math.abs(x) < edge.length / 2 - .06
            && (window.type !== 'cashier' || Math.abs(x) > .05))) {
            for (const side of [-1, 1]) for (const [y, expected] of [[.104, finish.skirting], [.106, finish.panel]]) {
              const hit = sample(along, y, 0, false, side); skirtingSamples++;
              if (hit?.object.material !== expected) issues.push({ kind: 'uneven-skirting-height', along, y, side });
            }
          }
          let cornerSamples = 0, competingFinishes = 0;
          if (window.type === 'cashier') {
            for (const [along, expected] of [[-edge.length / 4, -.145], [edge.length / 4, .098]]) {
              const hit = sample(along, .4), normal = hit && -(hit.point.x - edge.x) * edge.dz + (hit.point.z - edge.z) * edge.dx;
              recess.push({ along, normal, expected });
              if (normal === undefined || Math.abs(normal - expected) > .002) issues.push({ kind: 'counter-recess-changed', along, normal, expected });
            }
            // At the accessible bay's left corner, visible grey and ivory
            // faces must not compete at the same depth as the view moves.
            for (const inset of [-.003, -.001, .001, .003, .008, .016, .024, .032])
              for (const y of [.02, .06, .103, .115, .13, .20, .40, .70])
                for (const slope of [-.35, 0, .35]) {
                  const hits = sample(-edge.length / 2 + inset, y, slope, true), first = hits[0];
                  cornerSamples++;
                  if (first && hits.some(hit => hit.object.material !== first.object.material
                    && hit.distance - first.distance < .0005)) {
                    competingFinishes++;
                    issues.push({kind:'competing-corner-finishes',inset,y,slope});
                  }
                }
          }
          result.push({ floor: floor.id, type: window.type, number: window.number, at: [edge.x, edge.z], samples, skirtingSamples, cornerSamples, competingFinishes, recess, issues });
        }
      }
      return result;
    })()`);
    assert.deepEqual(browser.errors, []);
    results.push({ mobile, streaming: mobile, counters, runtimeErrors: 0 });
  } finally { await browser.close(); }
}
const output = process.env.TEST_ARTIFACTS || path.join(os.tmpdir(), 'opencode');
fs.writeFileSync(path.join(output, 'service-counter-closures.json'), JSON.stringify(results, null, 2) + '\n');
console.log(JSON.stringify(results.map(({ counters, ...scenario }) => ({ ...scenario,
  counters: counters.map(({ issues, ...counter }) => ({ ...counter, issues: issues.length })) }))));
if (!process.env.COUNTER_DIAGNOSTIC) for (const scenario of results) {
  assert.equal(scenario.counters.length, 5, '收费、取药及三处采血窗口必须全部复核');
  for (const counter of scenario.counters) assert.deepEqual(counter.issues, [], '服务台存在贯通缝隙或台柜退让改变');
}

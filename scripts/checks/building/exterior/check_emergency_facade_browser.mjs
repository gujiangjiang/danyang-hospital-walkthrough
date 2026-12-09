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

export function checkSouthWindowBand(h, T) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const world = h.built[1], result = { exteriorGlassRays: 0, shieldRays: 0, interiorShieldRays: 0,
    fixedCollisions: 0, firstFloorWallRays: 0 };
  h.scene.updateMatrixWorld(true);
  const meshes = [];
  world.group.traverseVisible(o => { if (o.isMesh) meshes.push(o); });
  // Independent source observations: 建筑15 CURTWALL4493–4496 and
  // CURTWALL4358–4361 flank COLUMN at x=14.1986–14.6007.
  for (const [a, b, panes, shielded] of [[9.0085, 14.1986, 4, false], [14.6007, 20.9888, 5, true]]) {
    for (let pane = 0; pane < panes; pane++) for (const fraction of [.25, .5, .75]) {
      const x = a + (b - a) * (pane + fraction) / panes;
      for (const y of [5.8, 6.4, 6.8]) {
        const hits = new T.Raycaster(new T.Vector3(x, y, 44.5), new T.Vector3(0, 0, -1), 0, 1)
          .intersectObjects(meshes, false);
        const glass = hits.findIndex(hit => hit.object.userData.architecturalGlass?.kind === 'window');
        assert(glass >= 0 && hits.slice(0, glass).every(hit => hit.object.material.transparent),
          'An exterior stone wall hides the CAD south window: ' + [x, y]);
        if (shielded) {
          assert(hits[glass].object.userData.sealedExteriorWindow, 'DSA exterior window lost its sealed finish');
          assert(hits.slice(glass + 1).some(hit => !hit.object.material.transparent), 'DSA radiation shield was removed');
          if (y === 6.8 && (!world.envelope || world.detailRoot?.visible)) {
            // Above the inset cupboards and control screens, inspect the
            // continuous clinical face without hitting their glass doors.
            const inside = new T.Raycaster(new T.Vector3(x, 7.2, 43.0), new T.Vector3(0, 0, 1), 0, 1)
              .intersectObjects(meshes, false);
            assert(inside[0] && !inside[0].object.material.transparent && inside[0].point.z < 43.5,
              'DSA must retain the continuous inner protective wall: ' + [x, y]);
            result.interiorShieldRays++;
          }
          result.shieldRays++;
        }
        result.exteriorGlassRays++;
      }
      if (!world.envelope || world.detailRoot?.visible) {
        assert(!world.collision.clear(x, 43.8, .02, false), 'South fixed glass lost collision');
        result.fixedCollisions++;
      }
    }
  }
  for (const x of [19.5, 20.4]) {
    const hit = new T.Raycaster(new T.Vector3(x, 1.7, 44.3), new T.Vector3(0, 0, -1), 0, 1)
      .intersectObject(h.built[0].group, true)[0];
    assert(hit && !hit.object.material.transparent, '建筑14 WALL3557 must remain solid');
    result.firstFloorWallRays++;
  }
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
          return {surrounds:(${checkWindowSurrounds.toString()})(h,T,inPolygon,windowProfile),
            south:(${checkSouthWindowBand.toString()})(h,T)};
        })()`);
        await browser.evaluate(`window.__hospital.go(1,42,51.7,12,42,-.35,.36)`);
        await browser.evaluate('window.__hospital.player.moveTo(27,53,-.35,12,42,.36)');
        await browser.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
        const screenshot = await browser.capture(`emergency-${mobile ? 'touch' : 'desktop'}-${full ? 'full' : 'streamed'}`);
        await browser.evaluate('window.__hospital.player.moveTo(13,58,-.35,13,40,.4)');
        await browser.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
        const southScreenshot = await browser.capture(`emergency-south-${mobile ? 'touch' : 'desktop'}-${full ? 'full' : 'streamed'}`);
        const activeSouth = full ? null : await browser.evaluate(`(async()=>{
          const h=window.__hospital,T=await import('/node_modules/three/build/three.module.js');
          const view=h.built[1].floor.views.find(v=>v.name==='DSA');
          if(!view||!await h.go(2,view.x,view.z,view.lookX,view.lookZ))throw new Error('DSA floor could not load');
          return (${checkSouthWindowBand.toString()})(h,T);
        })()`);
        assert.deepEqual(browser.errors, []);
        results.push({ mobile, full, ...result, activeSouth, screenshot, southScreenshot, errors: browser.errors });
      }
    } finally { await browser.close(); }
  }
  const output = process.env.TEST_ARTIFACTS || path.join(process.env.TMPDIR, 'opencode');
  const file = path.join(output, 'emergency-facade-validation.json');
  fs.writeFileSync(file, JSON.stringify(results, null, 2));
  console.log(JSON.stringify({ file, results }, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === new URL(import.meta.url).pathname) await main();

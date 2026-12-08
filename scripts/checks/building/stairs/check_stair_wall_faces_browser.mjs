import assert from 'node:assert/strict';
import { browserSession } from '../../shared/browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const results = [];
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  try {
    for (const streaming of [false, true]) {
      await browser.navigate(streaming ? origin : new URL('?scene=full', origin).href);
      const result = await browser.evaluate(`(async () => {
        const h = window.__hospital, T = await import('/node_modules/three/build/three.module.js');
        const stairs = (await import('/src/data/config/stairs.json')).default;
        const { checkFlightWallJoints } = await import('/scripts/checks/building/stairs/check_stair_details.mjs');
        const result = { flatWallRays: 0, cornerRays: 0, flightJoints: 0 };
        for (const world of h.built) {
          await h.go(world.floor.id, 11.1, 1.1, 10.29, 1.35, 0, .3);
          h.scene.updateMatrixWorld(true);
          for (const z of Array.from({ length: 93 }, (_, i) => .20 + i * .025)) for (const y of [.55, 1.6, 2.5, 3.1, 4.2]) {
            const hit = new T.Raycaster(new T.Vector3(10.8, world.floor.y + y, z), new T.Vector3(-1, 0, 0), 0, .7)
              .intersectObject(world.group, true)[0];
            if (!hit || Math.abs(hit.point.x - 10.290) > .003 || Math.abs(hit.face.normal.x) < .999)
              throw new Error(world.floor.id+'F LT2西墙凹槽或缺口：'+JSON.stringify({z,y,at:hit?.point.toArray()}));
            result.flatWallRays++;
          }
          const heads = [[2.701, -1], ...(world.floor.id === 1 ? [[0, 1]] : [])];
          for (const [z, side] of heads) for (const x of [10.292, 10.296, 10.302, 10.31, 10.33]) for (const y of [2.5, 3.1, 4.2]) {
            const hit = new T.Raycaster(new T.Vector3(x, world.floor.y + y, z + side * .5), new T.Vector3(0, 0, -side), 0, .7)
              .intersectObject(world.group, true)[0];
            if (!hit || Math.abs(hit.point.z - (z + side * (z ? .089 : .1205))) > .004)
              throw new Error(world.floor.id+'F LT2门楣与西墙交界裂缝：'+JSON.stringify({x,y,z,at:hit?.point.toArray()}));
            result.cornerRays++;
          }
          // Existing joint check addresses all three stairwells on this loaded floor.
          result.flightJoints += checkFlightWallJoints(h, T, stairs, world.floor.id).treads;
        }
        return result;
      })()`);
      results.push({ mobile, streaming, ...result });
    }
    assert.deepEqual(browser.errors, []);
  } finally { await browser.close(); }
}
console.log(JSON.stringify(results));

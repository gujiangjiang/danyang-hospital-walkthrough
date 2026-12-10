import assert from 'node:assert/strict';
import { browserSession } from '../../shared/browser-session.mjs';

async function checkSkirting() {
  const h = window.__hospital;
  const T = await import('/node_modules/three/build/three.module.js');
  const { finish } = await import('/src/render/materials/finishes.js');
  const { MAT } = await import('/src/render/materials/palette.js');
  const { inPolygon } = await import('/src/scene/spatial/polygons.js');
  const result = { landings: 0, mainSkirting: 0, halfLandingRays: 0, treads: 0, upperJoints: 0,
    shaftPaint: 0, openTreads: 0, openUpperJoints: 0 };
  const ray = new T.Raycaster();
  const worlds = new Map([...h.built, ...h.frames].map(world => [world.floor.id, world]));
  for (const world of worlds.values()) for (const stair of world.floor.stairs) {
    const { id: floor, y, doors, walls, columns } = world.floor;
    const ring = stair.enclosures[Math.max(0, Math.min(floor - 1, 2))];
    const north = ring[0][1], south = ring.at(-1)[1];
    const first = stair.firstFloor ?? 0, top = stair.id === 'LT3' ? 4 : 16;
    const tread = (stair.end - stair.start) / 14;
    if (await h.go(floor, stair.start - .5, (north + south) / 2, stair.end, north) === false)
      throw Error(`${floor}F ${stair.id} 场景未就绪`);
    h.scene.updateMatrixWorld(true);
    const meshes = [], upperSlab = [];
    world.group.traverseVisible(o => {
      if (o.isMesh && (o.material === finish.skirting || o.material === MAT.wall)) meshes.push(o);
    });
    worlds.get(floor + 1)?.group.traverseVisible(o => {
      if (o.isMesh && !o.material.transparent) upperSlab.push(o);
    });
    const solids = [...walls, ...columns];
    const touchesWall = (x, z, nx, nz) => solids.some(p => inPolygon(p, x - nx * .004, z - nz * .004));
    const probe = (x, z, nx, nz, height, material, label, tolerance = .009) => {
      ray.set(new T.Vector3(x + nx * .025, y + height, z + nz * .025), new T.Vector3(-nx, 0, -nz));
      ray.far = .035;
      const targets = material === finish.skirting && height >= 4.21 ? [...meshes, ...upperSlab] : meshes;
      const hits = ray.intersectObjects(targets, false);
      if (!material) {
        if (hits.some(hit => hit.object.material === finish.skirting))
          throw Error(`${floor}F ${stair.id} ${label}: ${[x, height, z]}`);
        return;
      }
      const hit = hits[0];
      if (!hit || hit.object.material !== material || Math.abs(hit.distance - .025) > tolerance
        || hits.some(other => other.object.material !== material && Math.abs(other.distance - hit.distance) < .0001))
        throw Error(`${floor}F ${stair.id} ${label}: ${JSON.stringify({ x, z, height, hit: hit?.point.toArray(),
          material: hit?.object.material.color.getHexString() })}`);
    };
    const mainSkirting = (x, z, nx, nz) => {
      if (!touchesWall(x, z, nx, nz)) return;
      if (doors.some(door => {
        const dx = door.b[0] - door.a[0], dz = door.b[1] - door.a[1], length = Math.hypot(dx, dz);
        const along = ((x - door.a[0]) * dx + (z - door.a[1]) * dz) / length;
        return along > -.06 && along < length + .06
          && Math.abs((x - door.a[0]) * dz - (z - door.a[1]) * dx) / length < (door.depth || .18) / 2 + .02;
      })) return;
      probe(x, z, nx, nz, .055, finish.skirting, '主平台踢脚线中断');
      result.mainSkirting++;
    };
    for (const t of [.25, .6, .95]) {
      const x = ring[0][0] + (stair.start - ring[0][0]) * t;
      mainSkirting(x, north, 0, 1);
      mainSkirting(x, south, 0, -1);
    }
    if (stair.id === 'LT1' && floor === 1)
      for (const z of [8.4, 8.8, 9.3, 9.7]) mainSkirting(47.472, z, 1, 0);
    result.landings++;

    for (const [lane, z, nz] of [['north', north, 1], ['south', south, -1]]) {
      const ascending = lane === stair.ascending;
      // The LT2 template leaves the original tower facade and windows in
      // place. Where they sit back from the tread, nothing should float at
      // the outline of the nominal shaft.
      const backed = x => !world.floor.structure || touchesWall(x, z, 0, nz);
      if (!ascending && floor > first) {
        const x = stair.start + .43 * tread;
        if (backed(x)) {
          probe(x, z, 0, nz, .05, finish.skirting, '上层主平台与到达踏步接头中断');
          probe(x, z, 0, nz, .13, MAT.wall, '上层主平台踢脚线超高');
          result.upperJoints++;
        } else {
          probe(x, z, 0, nz, .05, null, '上层出步临空处出现踢脚线');
          result.openUpperJoints++;
        }
      }
      // A per-storey horizontal strip at this height would float over the
      // stairwell. LT3 starts above a filled 1F floor on its return side.
      const filled = stair.id === 'LT3' && floor === first && !ascending;
      for (const t of [.26, .57, .81]) {
        const x = stair.start + t * (stair.end - stair.start);
        probe(x, z, 0, nz, .056, filled ? finish.skirting : backed(x) ? MAT.wall : null, '梯段下方墙面饰面错误');
        if (!filled && backed(x)) result.shaftPaint++;
      }
      if (floor === top) continue;
      for (let step = 0; step < 14; step++) {
        if (!ascending && step === 0) continue; // This tread meets the next floor's wall.
        const rise = 2.25 / 14;
        const bottom = (ascending ? step + 1 : 28 - step) * rise;
        const fraction = .63;
        const x = stair.start + (step + fraction) * tread;
        const upperEdge = .105 + Math.min(ascending ? 2.25 : 4.5, bottom + (ascending ? fraction : 1 - fraction) * rise);
        if (!backed(x)) {
          probe(x, z, 0, nz, Math.min(upperEdge - .004, 4.496), null, '梯段临空处出现踢脚线');
          result.openTreads++;
          continue;
        }
        probe(x, z, 0, nz, Math.min(upperEdge - .004, 4.496), finish.skirting, '梯段踢脚线上缘缺失');
        if (upperEdge < 4.49) probe(x, z, 0, nz, upperEdge + .005, MAT.wall, '梯段上缘未随坡度收口');
        // The LT2 exterior window interrupts the original wall below its head;
        // there is no paint surface to sample inside that opening.
        if (stair.id !== 'LT2' || ascending || bottom - .006 > 2.52)
          probe(x, z, 0, nz, bottom - .006, MAT.wall, '踢脚线下缘未贴合踏步');
        result.treads++;
      }
    }
    // Include the measured east wall, LT1's oblique return and LT2's column
    // jog, along with the two sides of the half landing. No trim at its open edge.
    for (const [i, a] of ring.entries()) {
      const b = ring[(i + 1) % ring.length];
      const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
      for (const t of [.23, .58, .83]) {
        const x = a[0] + dx * t, z = a[1] + dz * t;
        if (x < stair.end + .015) continue;
        probe(x, z, -dz / length, dx / length, 2.303, floor < top ? finish.skirting : MAT.wall, '半平台墙脚饰面错误');
        probe(x, z, -dz / length, dx / length, 2.535, MAT.wall, '半平台上方出现多余饰面');
        result.halfLandingRays += 2;
      }
    }
  }
  if (result.landings !== 38 || result.treads + result.openTreads !== 945
    || result.upperJoints + result.openUpperJoints !== 35 || result.halfLandingRays < 350)
    throw Error(`楼梯踢脚线覆盖不足：${JSON.stringify(result)}`);
  return result;
}

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const results = [];
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  try {
    for (const streaming of [false, true]) {
      await browser.navigate(new URL(streaming ? '' : '?scene=full', origin).href);
      const checks = await browser.evaluate(`(${checkSkirting})()`);
      const screenshots = [];
      for (const [name, pose] of Object.entries({
        lt1Flight: [1, 48.30, 10.83, 51, 11.52, 0, -.20],
        lt1HalfLanding: [1, 51.55, 10.80, 52.71, 10.32, 2.25, -.50],
        lt2HalfLanding: [4, 15.70, 1.83, 16.57, 1.26, 15.75, -.50],
      })) {
        await browser.evaluate(`(async () => {
          const [floor, x, z, lookX, lookZ, y, pitch] = ${JSON.stringify(pose)};
          await __hospital.go(floor, x, z, lookX, lookZ, y, pitch);
          __hospital.player.moveTo(x, z, y, lookX, lookZ, pitch);
          await new Promise(requestAnimationFrame);
        })()`);
        screenshots.push(await browser.capture(`skirting-${mobile?'touch':'desktop'}-${streaming?'stream':'full'}-${name}`));
      }
      results.push({ mobile, streaming, checks, screenshots });
    }
    assert.deepEqual(browser.errors, []);
  } finally { await browser.close(); }
}
console.log(JSON.stringify(results));

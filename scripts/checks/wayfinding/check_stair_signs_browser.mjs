import assert from 'node:assert/strict';
import { browserSession } from '../shared/browser-session.mjs';

const url = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const checks = `(async onlyFloor => {
    const h = window.__hospital, THREE = await import('/node_modules/three/build/three.module.js');
    const { floorElevation } = await import('/src/data/floor-levels.js');
    const { finish } = await import('/src/render/materials/finishes.js');
    const result = { markers: 0, halfLandings: 0, printedFaces: 0, backingRays: 0, doorMarkers: 0, lt1Exits: 0, minCeilingGapMm: Infinity };
    h.scene.updateMatrixWorld(true);
    const meshes = [];
    h.scene.traverseVisible(o => { if (o.isMesh) meshes.push(o); });
    const upward = new THREE.Vector3(0, 1, 0);
    const stairCeilings = h.staircases.group.getObjectByName('楼梯间 · 平台吊顶与井顶灯具');
    h.staircases.group.traverse(board => {
      const marker = board.userData.floorMarker;
      const data = marker || board.userData.stairDirection;
      if (!data || (onlyFloor != null && marker?.floor !== onlyFloor)) return;
      const n = board.getWorldDirection(new THREE.Vector3());
      const face = board.children.find(o => o.geometry?.type === 'PlaneGeometry' || o.geometry?.type === 'CircleGeometry');
      // Sample inside the printed triangles, away from their shared edges.
      const samples = [-.161, .0021, .163].flatMap(x => [-.1198, .0013, .1227].map(y => [x, y]));
      const radius = board.userData.wallMounted.height / 2;
      if (marker) for (let i = 0; i < 16; i++) {
        const angle = .031 + i * Math.PI / 8;
        samples.push([Math.cos(angle) * (radius - .014), Math.sin(angle) * (radius - .014)]);
      }
      const eye = board.localToWorld(new THREE.Vector3(0, 0, .95));
      eye.y = marker ? floorElevation(data.floor) + 1.65 : 0;
      const name = board.name + ' / ' + data.stair;
      for (const [x, y] of samples) {
        const p = board.localToWorld(new THREE.Vector3(x, y, .013));
        const from = data.door ? eye : p.clone().addScaledVector(n, .40);
        const hit = new THREE.Raycaster(from, p.clone().sub(from).normalize(), 0, from.distanceTo(p) + .002)
          .intersectObjects(meshes, false)[0];
        if (hit?.object !== face) throw new Error(name + ' 牌面或外圈被遮挡：' + [x, y,
          hit?.object.name, hit?.object.parent?.name, hit?.object.parent?.parent?.name, hit?.point.toArray()]);
        const behind = p.clone().addScaledVector(n, -.022);
        const backing = new THREE.Raycaster(behind, n.clone().negate(), 0, .04)
          .intersectObjects(meshes, false).find(hit => !hit.object.material.transparent);
        if (!backing) throw new Error(name + ' 缺少墙面承托');
        result.printedFaces++; result.backingRays++;
      }
      if (marker) {
        if (data.label !== (data.floor === 0 ? 'B1' : data.floor + 'F')) throw new Error('楼层牌层数错误');
        const world = h.built[data.floor - 1], base = floorElevation(data.floor);
        if (data.door) {
          const [x, z] = data.door;
          const trim = new THREE.Raycaster(new THREE.Vector3(x, base + 3.05, z), upward.clone().negate(), 0, 1.05)
            .intersectObject(world.detailRoot ?? world.group, true).find(hit => hit.object.material === finish.doorFrame);
          const gap = trim && board.position.y - radius - trim.point.y;
          if (!(gap >= .065 && gap <= .085)) throw new Error(name + ' 圆牌未接近门框顶：' + gap);
          result.doorMarkers++;
        }
        const ceilings = [stairCeilings];
        if (world?.overhead) ceilings.push(world.overhead);
        for (const x of [-.22, 0, .22]) {
          const from = board.localToWorld(new THREE.Vector3(x, 0, .013)); from.y = base + 2.05;
          const roof = new THREE.Raycaster(from, upward, 0, 2.25).intersectObjects(ceilings, true)[0];
          const gap = roof && roof.point.y - board.position.y - radius;
          if (!(gap >= .05)) throw new Error(name + ' 圆牌上缘缺少吊顶净空：' + gap);
          result.minCeilingGapMm = Math.min(result.minCeilingGapMm, Math.round(gap * 1000));
        }
        if (data.stair === 'LT1' && data.floor >= 1 && data.floor <= 3) {
          if (!data.door) throw new Error('LT1楼层圆牌必须安装于实际出口门上方');
          if (Math.hypot(board.position.x - data.door[0], board.position.z - data.door[1]) > .16)
            throw new Error('LT1楼层圆牌偏离出口门中心');
          if (Math.abs(data.door[0] - 45.599) < .003) result.lt1Exits++;
        }
        result.markers++;
      } else {
        if (data.upperFloor !== data.lowerFloor + 1) throw new Error('半平台楼层顺序错误');
        result.halfLandings++;
      }
    });
    return result;
  })`;

const browser = await browserSession({ mobile: process.env.TEST_MOBILE === '1' });
try {
  await browser.navigate(new URL('?scene=full', url).href);
  const result = await browser.evaluate(`${checks}(null)`);
  assert.equal(result.markers, 40);
  assert.equal(result.halfLandings, 35);
  assert.equal(result.doorMarkers, 11);
  assert.equal(result.lt1Exits, 3);

  await browser.navigate(url);
  const streamed = await browser.evaluate(`(async () => {
    const h = window.__hospital, results = [];
    if (!h.stream) throw new Error('楼梯导视验收需覆盖按需场景');
    for (const world of h.built) {
      const view = world.floor.views[0];
      if (!await h.go(world.floor.id, view.x, view.z, view.lookX, view.lookZ)) throw new Error('不能进入楼层');
      results.push(await ${checks}(world.floor.id));
    }
    return results;
  })()`);
  assert.deepEqual(streamed.map(item => item.doorMarkers), [5, 3, 3]);
  assert.deepEqual(browser.errors, []);
  console.log(JSON.stringify({ full: result, streamed }));
} finally { await browser.close(); }

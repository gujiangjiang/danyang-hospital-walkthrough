import assert from 'node:assert/strict';
import { browserSession } from '../shared/browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const results = [];
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  try {
    for (const streaming of [false, true]) {
      await browser.navigate(streaming ? origin : new URL('?scene=full', origin).href);
      const result = await browser.evaluate(`(async () => {
        const h = window.__hospital, THREE = await import('/node_modules/three/build/three.module.js');
        const result = { boards: 0, faceRays: 0, backingRays: 0, sharedBoards: 0 };
        for (const world of h.built) {
          await h.go(world.floor.id, 8, 10.89, 10, 10.89);
          const boards = []; world.group.traverse(o => { if (o.userData.floorIndex) boards.push(o); });
          if (boards.length !== 5) throw new Error(world.floor.id + 'F 索引缺失或重复');
          for (const board of boards) {
            const data = board.userData.floorIndex;
            const normal = board.getWorldDirection(new THREE.Vector3());
            const centre = board.getWorldPosition(new THREE.Vector3());
            await h.go(world.floor.id, centre.x + normal.x * 1.3, centre.z + normal.z * 1.3, centre.x, centre.z);
            for (const door of world.doors.filter(door => Math.hypot(door.x - centre.x, door.z - centre.z) < 2)) {
              // LT3 follows the stair-exit axis; visibility with the passage closed is sufficient.
              if (data.id === 'stair-west') door.hold = 0;
              else door.activate();
              door.update(1, null, 'manual');
            }
            h.scene.updateMatrixWorld(true);
            const active = data.rows.filter(row => row.active);
            if (active.length !== 1 || active[0].label !== data.current) throw new Error('当前楼层未唯一高亮');
            if (!data.rows.some(row => row.floors[0] === 4 && row.detail === '暂未开放')) throw new Error('框架楼层状态错误');
            const face = board.children.find(o => o.geometry?.type === 'PlaneGeometry');
            for (const x of [-.48, -.24, 0, .24, .48]) for (const y of [-.48, -.24, 0, .24, .48]) {
              const p = board.localToWorld(new THREE.Vector3(data.width * x, data.height * y, .013));
              for (const tilt of [0, .15]) {
                const eye = p.clone().addScaledVector(normal, .7); eye.y -= tilt;
                const hit = new THREE.Raycaster(eye, p.clone().sub(eye).normalize(), 0, .8)
                  .intersectObject(world.group, true)[0];
                if (hit?.object !== face) throw new Error(board.name + ' 被遮挡：' + [x, y]);
                result.faceRays++;
              }
              const backing = new THREE.Raycaster(p.clone().addScaledVector(normal, -.03), normal.clone().negate(), 0, .045)
                .intersectObject(world.group, true).find(hit => !hit.object.material.transparent);
              if (!backing) throw new Error(board.name + ' 未贴合实墙');
              result.backingRays++;
            }
            if (data.serves.includes('DT5')) {
              if (!data.serves.includes('LT2')) throw new Error('污物电梯与楼梯出口未共用索引');
              result.sharedBoards++;
            }
            result.boards++;
          }
        }
        if (result.boards !== 15 || result.sharedBoards !== 3) throw new Error('楼层索引覆盖不足');
        return result;
      })()`);
      results.push({ mobile, streaming, ...result });
    }
    assert.deepEqual(browser.errors, []);
  } finally { await browser.close(); }
}
console.log(JSON.stringify(results));

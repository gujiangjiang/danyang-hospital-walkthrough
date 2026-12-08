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
        const stairs = await fetch('/src/data/config/stairs.json').then(r => r.json());
        const result = { boards: 0, faceRays: 0, backingRays: 0, serviceLiftBoards: 0, serviceStairBoards: 0,
          liftCoverage: 0, stairCoverage: 0 };
        for (const world of h.built) {
          await h.go(world.floor.id, 8, 10.89, 10, 10.89);
          const boards = []; world.group.traverse(o => { if (o.userData.floorIndex) boards.push(o); });
          if (boards.length !== 7) throw new Error(world.floor.id + 'F 索引缺失或重复');
          // A count and wall check alone allowed an LT1 board on the lab wall.
          // Check actual service coverage and the arriving side of each bank.
          for (const lift of world.floor.lifts) {
            const assigned = boards.filter(b => b.userData.floorIndex.serves.includes(lift.id));
            if (assigned.length !== 1) throw new Error(lift.id + '电梯口索引缺失或重复');
            const board = assigned[0], data = board.userData.floorIndex;
            if (Math.hypot(data.at[0] - lift.front[0], data.at[1] - lift.front[1]) > 2)
              throw new Error(lift.id + '索引不在电梯口');
            if (lift.id !== 'DT5') {
              const n = board.getWorldDirection(new THREE.Vector3());
              if (n.x * lift.normal[0] + n.z * lift.normal[1] < .99)
                throw new Error(lift.id + '索引不朝向电梯到达侧');
            }
            result.liftCoverage++;
          }
          for (const stair of stairs) {
            const assigned = boards.filter(b => b.userData.floorIndex.serves.includes(stair.id));
            if (assigned.length !== 1) throw new Error(stair.id + '楼梯索引缺失或重复');
            if (stair.id === 'LT1' && world.floor.id > 1) {
              const [x, z] = assigned[0].userData.floorIndex.at;
              if (x < stair.bounds[0] || x > stair.start || z < 8.25 || z > 8.30)
                throw new Error('LT1索引应设在平台北侧内墙，不能借用检验或病区走廊外墙');
            }
            result.stairCoverage++;
          }
          for (const board of boards) {
            const data = board.userData.floorIndex;
            const normal = board.getWorldDirection(new THREE.Vector3());
            const centre = board.getWorldPosition(new THREE.Vector3());
            await h.go(world.floor.id, centre.x + normal.x * 1.3, centre.z + normal.z * 1.3, centre.x, centre.z);
            for (const door of world.doors.filter(door => Math.hypot(door.x - centre.x, door.z - centre.z) < 2)) {
              // LT2 is centred on its landing wall and LT3 on its exit axis.
              // Their CAD passage leaves may temporarily cover the wall board.
              if (['stair-west', 'service-stair'].includes(data.id)) door.hold = 0;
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
              if (data.serves.includes('LT2')) throw new Error('污物电梯仍与楼梯共用索引');
              if (Math.hypot(...data.at.map((v, i) => v - [12.86, 5.415][i])) > .001)
                throw new Error('污物电梯门旁原索引被移动');
              result.serviceLiftBoards++;
            }
            if (data.serves.includes('LT2')) {
              if (data.serves.length !== 1 || Math.abs(data.at[1] - 1.365) > .002 || Math.abs(normal.x - 1) > .001)
                throw new Error('LT2索引未在平台西墙正中独立安装');
              result.serviceStairBoards++;
              // Opening the adjacent leaf must not strike the mounted board.
              for (const door of world.doors.filter(door => Math.hypot(door.x - centre.x, door.z - centre.z) < 2)) {
                for (const progress of [.5, 1]) {
                  door.open = 0; door.activate(); door.update(progress / 2.6, null, 'manual');
                  h.scene.updateMatrixWorld(true);
                  for (const x of [-.48, 0, .48]) for (const y of [-.48, 0, .48]) {
                    const p = board.localToWorld(new THREE.Vector3(data.width * x, data.height * y, .013));
                    const contact = new THREE.Raycaster(p, normal, .001, .015)
                      .intersectObject(world.group, true).find(hit => !hit.object.material.transparent);
                    if (contact) throw new Error('LT2门扇距楼梯索引不足15毫米');
                  }
                }
                door.hold = 0; door.update(1, null, 'manual');
              }
            }
            result.boards++;
          }
        }
        if (result.boards !== 21 || result.serviceLiftBoards !== 3 || result.serviceStairBoards !== 3
          || result.liftCoverage !== 21 || result.stairCoverage !== 9)
          throw new Error('楼层索引覆盖不足');
        return result;
      })()`);
      results.push({ mobile, streaming, ...result });
    }
    assert.deepEqual(browser.errors, []);
  } finally { await browser.close(); }
}
console.log(JSON.stringify(results));

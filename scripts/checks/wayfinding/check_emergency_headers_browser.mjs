import assert from 'node:assert/strict';
import { browserSession } from '../shared/browser-session.mjs';

const floorFilter = Number(process.env.EMERGENCY_FLOOR || 0);
const browser = await browserSession({ mobile: process.env.TEST_MOBILE === '1' });
try {
  const placements = [];
  for (const full of [true, false]) {
    const base = process.env.TEST_URL || 'http://127.0.0.1:5196/';
    await browser.navigate(full ? new URL('?scene=full', base).href : base);
    placements.push(await browser.evaluate(`(async () => {
      const h = window.__hospital;
      const THREE = await import('/node_modules/three/build/three.module.js');
      const data = (await import('/src/data/generated/fire-safety-data.json')).default;
      const { resuscitationExitHeaders } = await import('/src/spaces/wayfinding/emergency-exit-layouts.js');
      const check = (condition, message) => { if (!condition) throw new Error(message); };
      const result = [];
      for (const world of h.built) {
        const floor = world.floor.id;
        if (${floorFilter} && floor !== ${floorFilter}) continue;
        if (!${full}) {
          const view = world.floor.views[0];
          check(await h.go(floor, view.x, view.z, view.lookX, view.lookZ), '无法进入楼层：' + floor);
        }
        h.scene.updateMatrixWorld(true);
        const root = world.detailRoot || world.group, boards = [];
        root.traverse(board => { if (board.userData.emergencyExitSign?.exitId) boards.push(board); });
        const expected = [...data.floors.find(item => item.id === floor).exits, ...resuscitationExitHeaders(world.floor)];
        check(boards.length === expected.length && new Set(boards.map(b => b.userData.emergencyExitSign.exitId)).size === boards.length,
          '门头出口牌缺失或重复：' + floor);
        if (floor === 1) {
          const north = boards.find(b => b.userData.emergencyExitSign.exitId === 'F1-RESUS-N');
          check(north && Math.hypot(north.position.x - 22.0895, north.position.z - 9.9) < .2
            && north.getWorldDirection(new THREE.Vector3()).z > .99, '北门须为CT／DR走廊FMZ1823');
          check(!boards.some(b => Math.hypot(b.position.x - 27.241, b.position.z - 16.06) < .55), '医护工作区入口误挂出口牌');
        }
        for (const board of boards) {
          const tag = board.userData.emergencyExitSign, id = tag.exitId;
          const exit = expected.find(item => item.id === id);
          check(exit && Math.hypot(board.position.x - exit.at[0], board.position.z - exit.at[1]) < .3
            && board.position.y - tag.height / 2 > exit.height
            && board.position.y + tag.height / 2 < world.floor.ceiling, '出口牌未对准门洞或超出门楣净空：' + id);
          check(tag.width === .33 && tag.height === .12 && tag.thickness === .01
            && board.getWorldScale(new THREE.Vector3()).distanceTo(new THREE.Vector3(1, 1, 1)) < .000001,
            '出口牌须保持33×12厘米固定尺寸：' + id);
          const center = board.getWorldPosition(new THREE.Vector3());
          const normal = board.getWorldDirection(new THREE.Vector3());
          const tangent = new THREE.Vector3(1, 0, 0).transformDirection(board.matrixWorld);
          const body = object => {
            for (let node = object; node; node = node.parent) if (node === board) return true;
            return false;
          };
          let maxGap = 0;
          // Probe the actual mesh, including corners, rather than trusting an
          // offset relative to the door's recorded centre line or wall depth.
          for (const across of [-.145, 0, .145]) for (const up of [-.05, 0, .05]) {
            const rear = center.clone().addScaledVector(tangent, across).addScaledVector(normal, -.0055);
            rear.y += up;
            const support = new THREE.Raycaster(rear, normal.clone().negate(), 0, .02)
              .intersectObject(root, true).find(hit => !body(hit.object) && !hit.object.material?.transparent);
            check(support && support.distance > .0001 && support.distance < .003,
              '出口牌背部悬空或穿墙：' + id + ' / ' + across + ',' + up + ' / ' + support?.distance);
            maxGap = Math.max(maxGap, support.distance);
            const front = rear.clone().addScaledVector(normal, .261);
            const visible = new THREE.Raycaster(front, normal.clone().negate(), 0, .27)
              .intersectObject(root, true).find(hit => !hit.object.material?.transparent || hit.object.material.opacity >= .99);
            check(visible && body(visible.object), '出口牌正面被遮挡：' + id);
          }
          result.push({ floor, id, position: board.position.toArray(), yaw: board.rotation.y,
            wallGapMm: Math.round(maxGap * 1000 * 100) / 100 });
        }
      }
      return result.sort((a, b) => a.id.localeCompare(b.id));
    })()`));
  }
  assert.deepEqual(placements[0], placements[1], '完整与按需场景的门头出口牌位置或墙面间距不同');
  assert.deepEqual(browser.errors, []);
  console.log(JSON.stringify({ exitHeaders: placements[0].length, wallSupportSamples: placements[0].length * 9,
    wallGapMm: [...new Set(placements[0].map(p => p.wallGapMm))], fullAndStreaming: true, placements: placements[0] }));
} finally {
  await browser.close();
}

import assert from 'node:assert/strict';
import { browserSession } from '../shared/browser-session.mjs';

const browser = await browserSession();
try {
  await browser.navigate(new URL('?scene=full', process.env.TEST_URL || 'http://127.0.0.1:5196/').href);
  const result = await browser.evaluate(`(async () => {
    const h = window.__hospital, THREE = await import('/node_modules/three/build/three.module.js');
    const result = { markers: 0, halfLandings: 0, printedFaces: 0, backingRays: 0 };
    h.scene.updateMatrixWorld(true);
    h.staircases.group.traverse(board => {
      const data = board.userData.floorMarker || board.userData.stairDirection;
      if (!data) return;
      const n = board.getWorldDirection(new THREE.Vector3());
      const face = board.children.find(o => o.geometry?.type === 'PlaneGeometry' || o.geometry?.type === 'CircleGeometry');
      for (const x of [-.16, 0, .16]) for (const y of [-.12, 0, .12]) {
        const p = board.localToWorld(new THREE.Vector3(x, y, .013));
        const hit = new THREE.Raycaster(p.clone().addScaledVector(n, .40), n.clone().negate(), 0, .5)
          .intersectObject(h.scene, true)[0];
        if (hit?.object !== face) throw new Error(board.name + ' 牌面被遮挡');
        const behind = p.clone().addScaledVector(n, -.03);
        const backing = new THREE.Raycaster(behind, n.clone().negate(), 0, .04)
          .intersectObject(h.scene, true).find(hit => !hit.object.material.transparent);
        if (!backing) throw new Error(board.name + ' 缺少墙面承托');
        result.printedFaces++; result.backingRays++;
      }
      if (board.userData.floorMarker) {
        if (data.label !== (data.floor === 0 ? 'B1' : data.floor + 'F')) throw new Error('楼层牌层数错误');
        if (data.door && board.position.y - (data.floor - 1) * 4.5 - .26 < 2.4)
          throw new Error('楼层牌侵入门扇范围');
        result.markers++;
      } else {
        if (data.upperFloor !== data.lowerFloor + 1) throw new Error('半平台楼层顺序错误');
        result.halfLandings++;
      }
    });
    if (result.markers !== 39 || result.halfLandings !== 35) throw new Error('楼层标识覆盖不足：' + JSON.stringify(result));
    return result;
  })()`);
  assert.deepEqual(browser.errors, []);
  console.log(JSON.stringify(result));
} finally { await browser.close(); }

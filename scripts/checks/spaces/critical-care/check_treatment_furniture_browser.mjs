import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { browserSession } from '../../shared/browser-session.mjs';
import { installReviewMapProbe } from '../../shared/review-viewpoints.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const streamedOnly = process.argv.includes('--streamed-only');
const browser = await browserSession();
const report = { images: [] };

// Replacing the narrow white carts must not silently omit a cart or leave its
// wider push handle and side bins outside the collision/room clearance.
async function inspectTreatmentCarts() {
  const h = window.__hospital, THREE = await import('/node_modules/three/build/three.module.js');
  const { TREATMENT_CART_SIZE } = await import('/src/models/equipment/medical/carts/treatment-cart.js');
  const { rectangle, inPolygon } = await import('/src/scene/spatial/polygons.js');
  const { openingClearances, blocksOpening, footprintsOverlap } = await import('/src/scene/spatial/opening-clearance.js');
  const check = (ok, message) => { if (!ok) throw Error(message); };
  h.scene.updateMatrixWorld(true);
  const result = [];
  for (const b of h.built) {
    const carts = [];
    b.group.traverse(o => { if (o.userData.treatmentCart) carts.push(o); });
    check(carts.length === (b.floor.id === 1 ? 7 : 4), b.floor.id + 'F治疗车数量发生变化');
    const entries = [...new Set([...b.collision.cells.values()].flat())];
    const audit = b.group.children.find(o => o.userData.furnitureClearance)?.userData.furnitureClearance;
    for (const cart of carts) {
      const { x, z } = cart.position, box = new THREE.Box3().setFromObject(cart);
      const footprint = rectangle(x, z, ...TREATMENT_CART_SIZE, cart.rotation.y);
      const room = b.floor.rooms.find(poly => inPolygon(poly, x, z));
      check(Math.abs(box.min.y - b.floor.y) < .002, cart.name + '脚轮未接地');
      check(!blocksOpening(footprint, openingClearances(b.floor)), cart.name + '占用门扇或入口净空');
      if (room) for (const px of [box.min.x, box.max.x]) for (const pz of [box.min.z, box.max.z])
        check(inPolygon(room, px, pz), cart.name + '伸入墙柱或相邻房间');
      check(entries.some(({ bounds: [a, c, A, C] }) => Math.abs((a + A) / 2 - x) < .001
        && Math.abs((c + C) / 2 - z) < .001 && a <= box.min.x + .001 && A >= box.max.x - .001
        && c <= box.min.z + .001 && C >= box.max.z - .001), cart.name + '碰撞未包含推手或侧挂桶');
      for (const other of audit.placed) {
        const own = footprint.every((p, i) => p.every((v, j) => Math.abs(v - other.polygon[i][j]) < .001));
        check(own || !footprintsOverlap(footprint, other.polygon), cart.name + '与其他陈设重叠：' + other.name);
      }
      let casters = 0, brakes = 0;
      cart.traverse(o => { if (o.userData.cartCaster) { casters++; if (o.userData.cartCaster.brake) brakes++; } });
      check(casters === 4 && brakes === 2 && cart.userData.treatmentCart.drawers === 2, cart.name + '未使用统一双抽屉模型');
      for (const name of ['双层托盘、双抽屉、护栏与推手', '器械盘、棉球罐、消毒液与无菌敷料', '侧挂分类桶与锐器盒'])
        check(cart.getObjectByName(name), cart.name + '缺少蓝色款组件：' + name);
      result.push({ floor: b.floor.id, name: cart.name, x, z, casters, brakes, doorsClear: true, collisionsComplete: true });
    }
  }
  return result;
}

// Inspect installed geometry and real walking collisions, independently of
// the layout configuration. The old generic furniture blocked the long aisle.
async function inspectFurniture() {
  const h = window.__hospital, b = h.built[0];
  const THREE = await import('/node_modules/three/build/three.module.js');
  const check = (ok, message) => { if (!ok) throw Error(message); };
  const items = [];
  b.group.updateMatrixWorld(true);
  b.group.traverse(o => { if (o.userData.treatmentFurniture) items.push(o); });
  check(items.length === 2, '治疗室应有一辆抽屉车及一个洗手柜');
  check(!b.group.getObjectByName('抢救大厅 · 治疗室 · 室内陈设'), '通用家具仍重复装入专用治疗室');
  const entries = [...new Set([b.collision, b.collision.detail].filter(Boolean)
    .flatMap(collision => [...collision.cells.values()].flat()))];
  const furniture = items.map(item => {
    const box = new THREE.Box3().setFromObject(item);
    check(Math.abs(box.min.y) < .002, item.name + '未接地');
    check(box.min.z >= 20.529 && box.min.z < 20.61 && box.max.z < 21.20, item.name + '未沿入口左侧墙摆放');
    check(box.min.x > 28.9 && box.max.x < 31.3, item.name + '占用门扇或其他工位');
    check(entries.some(({ bounds: [x, z, X, Z] }) => x <= box.min.x + .001 && X >= box.max.x - .001
      && z <= box.min.z + .001 && Z >= box.max.z - .001 && X - x < 1 && Z - z < .7), item.name + '碰撞未覆盖完整模型');
    return { type: item.userData.treatmentFurniture, bounds: [box.min.toArray(), box.max.toArray()] };
  });
  const cart = items.find(o => o.userData.treatmentFurniture === 'treatment-cart');
  const wash = items.find(o => o.userData.treatmentFurniture === 'wash-cabinet');
  let casters = 0, brakes = 0, mirrors = 0;
  cart.traverse(o => { if (o.userData.cartCaster) { casters++; if (o.userData.cartCaster.brake) brakes++; } });
  const { MAT } = await import('/src/render/materials/palette.js');
  wash.traverse(o => { if (o.material === MAT.mirror) mirrors++; });
  check(casters === 4 && brakes === 2, '治疗车缺少完整脚轮或刹车');
  check(mirrors === 0, '贴墙洗手柜仍有悬浮镜面');
  const splash = wash.getObjectByName('连续挡水背板与感应龙头');
  const splashBounds = new THREE.Box3().setFromObject(splash);
  check(Math.abs(splashBounds.min.y - .938) < .002 && Math.abs(splashBounds.min.z - 20.53) < .002,
    '洗手柜背板没有接齐台面和墙面');
  for (const [name, x, z] of [['消毒液', -.220, .118], ['器械盘', .113, .065]]) {
    const support = new THREE.Raycaster(cart.localToWorld(new THREE.Vector3(x, .9016, z)), new THREE.Vector3(0, -1, 0), 0, .003)
      .intersectObject(cart.getObjectByName('双层托盘、双抽屉、护栏与推手'), true)[0];
    check(support && Math.abs(support.point.y - .9015) < .001, name + '下方缺少车台面承托');
  }
  const basin = new THREE.Raycaster(wash.localToWorld(new THREE.Vector3(0, 1.02, .025)),
    new THREE.Vector3(0, -1, 0), 0, .4).intersectObject(wash, true)[0];
  check(basin && basin.point.y < .81, '洗手盆开口被实心台面封住');
  let aisleSamples = 0, playerSteps = 0;
  for (let x = 28.63; x <= 34.10; x += .035) {
    check(b.collision.clear(x, 21.75, .40, false), '治疗室中央0.8米通路被占用：' + x); aisleSamples++;
  }
  const door = b.doors.find(d => Math.hypot(d.x - 27.599, d.z - 21.1535) < .003);
  check(door, '治疗室原入口缺失');
  const route = [[26.89, 21.1535], [28.63, 21.1535], [28.63, 21.75], [34.1, 21.75]];
  try {
    for (const mode of ['auto', 'manual']) {
      await h.go(1, ...route[0], ...route[1], 0, -.20);
      door.hold = 0; door.update(10, null, 'manual');
      const player = h.player, p = player.position;
      for (const target of [...route.slice(1), ...route.slice(0, -1).reverse()]) {
        player.keys.add('KeyW'); player.keyDeadline = Infinity;
        const count = Math.ceil(Math.hypot(p.x - target[0], p.z - target[1]) / .025);
        for (let i = 0; i < count + 100; i++) {
          const remaining = Math.hypot(p.x - target[0], p.z - target[1]);
          if (remaining < .0001) break;
          const dt = Math.min(.025, remaining) / 1.72;
          player.yaw = Math.atan2(p.x - target[0], p.z - target[1]);
          if (mode === 'manual' && !door.target && Math.hypot(p.x - door.x, p.z - door.z) < door.range) door.activate();
          door.update(dt, p, mode); player.speed = 1.72; player.update(dt, b.collision, false); playerSteps++;
        }
        check(Math.hypot(p.x - target[0], p.z - target[1]) < .001, mode + '模式实际进出或室内行走受阻：' + target);
      }
      player.resetInput();
    }
  } finally { h.player.resetInput(); door.hold = 0; door.update(10, null, 'manual'); }
  return { furniture, casters, brakes, supportedWorktopItems: 2, wallSupported: true, hollowBasin: true, aisleSamples, playerSteps, doorModes: 2 };
}

try {
  if (!streamedOnly) {
    await browser.navigate(new URL('?scene=full', origin).href);
    report.relatedRooms = await browser.evaluate(`(async()=>{
      const h=window.__hospital,THREE=await import('/node_modules/three/build/three.module.js');
      const {checkTreatmentRooms}=await import('/scripts/checks/spaces/critical-care/check_care_spaces.mjs');
      const result=checkTreatmentRooms(h,THREE);
      for(const floor of h.built)for(const room of floor.floor.districts.filter(r=>r.sourceLabel==='治疗室'))
        if(floor.group.getObjectByName(room.name+' · 室内陈设'))throw Error('改名治疗室重复布置：'+room.name);
      return result;
    })()`);
    report.carts = await browser.evaluate(`(${inspectTreatmentCarts})()`);
    report.full = await browser.evaluate(`(${inspectFurniture})()`);
    for (const [label, pose] of [
      ['entry', [28.40, 21.63, 31.10, 21.55, -.30]],
      ['furniture', [28.63, 21.65, 30.25, 20.80, -.37]],
      ['front', [30.06, 21.75, 30.10, 20.82, -.50]],
    ]) {
      await browser.evaluate(`window.__hospital.go(1,${pose.slice(0, 4)},0,${pose[4]})`);
      report.images.push(await browser.capture('treatment-' + label));
    }
  }
  await browser.navigate(origin);
  if (report.carts) {
    report.cartStreaming = [];
    for (const { floor, name, x, z } of report.carts) {
      report.cartStreaming.push(await browser.evaluate(`(async()=>{
        const h=window.__hospital;await h.go(${floor},${x + 1.1},${z + 1.1},${x},${z},${(floor - 1) * 4.5},-.45);
        let found;h.built[${floor - 1}].group.traverse(o=>{if(o.userData.treatmentCart&&Math.hypot(o.position.x-${x},o.position.z-${z})<.01)found=o});
        if(!found||h.stream.failures.size)throw Error('蓝色治疗车按需加载失败：'+${JSON.stringify(name)});
        return {floor:${floor},name:${JSON.stringify(name)},loaded:true};
      })()`));
    }
  }
  await browser.evaluate('window.__hospital.go(1,28.63,21.65,30.25,20.80,0,-.37)');
  report.streamed = await browser.evaluate(`(${inspectFurniture})()`);
  report.rebuilt = await browser.evaluate(`(async()=>{
    const h=window.__hospital,b=h.built[0],before=b.group.getObjectByName('抢救大厅 · 治疗室 · 蓝色双抽屉治疗车（入口侧）');
    await h.go(2,15.57,20.56,16.70,19.15,4.5,-.18);
    if(b.detailRoot)throw Error('治疗室未随跨层释放');
    await h.go(1,28.63,21.65,30.25,20.80,0,-.37);
    const after=b.group.getObjectByName('抢救大厅 · 治疗室 · 蓝色双抽屉治疗车（入口侧）');
    if(!after||after.uuid===before.uuid||h.stream.failures.size)throw Error('治疗室重建失败');
    return {released:true,rebuilt:true};
  })()`);
  await browser.command('Network.enable');
  await browser.command('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  await browser.navigate(new URL('../../../../dist/index.html', import.meta.url).href);
  await browser.evaluate(`(${installReviewMapProbe})([-3.1,-2.75,70.4,49.9]);document.getElementById('enter').click()`);
  report.offline = await browser.evaluate(`(async()=>{
    document.getElementById('openGuide').click();document.querySelectorAll('#guideTabs button')[0].click();
    const button=[...document.querySelectorAll('#viewList button')].find(b=>b.querySelector('strong')?.textContent==='抢救大厅 · 治疗室');
    if(!button)throw Error('离线地图缺少治疗室观察点');button.closest('details').open=true;button.click();
    return new Promise((resolve,reject)=>{const end=performance.now()+30000;function tick(){const p=window.__auditMapPose;
      if(p&&Math.hypot(p.x-28.63,p.z-21.07)<.02&&!document.querySelector('[aria-busy="true"]')&&!document.getElementById('guide').open)
        return resolve({pose:p,offline:!navigator.onLine});
      if(performance.now()>end)return reject(Error('离线治疗室未就绪'));requestAnimationFrame(tick)}tick()});
  })()`);
  assert.equal(report.offline.offline, true);
  const pose = () => browser.evaluate('({...window.__auditMapPose})');
  const wait = ms => browser.evaluate(`new Promise(resolve=>setTimeout(resolve,${ms}))`);
  const angle = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  const turn = async yaw => {
    const dx = -angle(yaw, (await pose()).yaw) / (.00217 * 1.32);
    const count = Math.max(1, Math.ceil(Math.abs(dx) / 400));
    const { x, y } = await browser.evaluate(`(()=>{const r=document.getElementById('scene').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
    for (let i = 0; i < count; i++) {
      await browser.command('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, buttons: 1, button: 'left', clickCount: 1 });
      await browser.command('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x + dx / count, y, buttons: 1, button: 'left' });
      await browser.command('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x + dx / count, y, buttons: 0, button: 'left', clickCount: 1 });
    }
    await wait(100);
    assert(Math.abs(angle(yaw, (await pose()).yaw)) < .035, '离线转向异常');
  };
  const key = type => browser.command('Input.dispatchKeyEvent', { type, key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87 });
  const walk = async target => {
    for (let i = 0; i < 18; i++) {
      const p = await pose(), distance = Math.hypot(p.x - target[0], p.z - target[1]);
      if (distance < .075) return;
      await turn(Math.atan2(p.x - target[0], p.z - target[1]));
      await key('keyDown');
      try { await wait(Math.min(1000, distance / 1.72 * 890 + 45)); } finally { await key('keyUp'); }
      await wait(100);
    }
    throw Error('离线治疗室行走受阻：' + target + ' / ' + JSON.stringify(await pose()));
  };
  const offlineRoute = [[28.63, 21.75], [34.1, 21.75], [28.63, 21.75], [28.63, 21.1535], [26.89, 21.1535], [28.63, 21.1535], [28.63, 21.65]];
  for (const target of offlineRoute) await walk(target);
  report.offline.walking = { waypoints: offlineRoute.length, final: await pose(), enteredAndExited: true, aisleRoundTrip: true };
  await turn(Math.atan2(28.63 - 30.25, 21.65 - 20.80));
  report.images.push(await browser.capture('treatment-offline'));
  assert.deepEqual(browser.errors, []);
  const file = path.join(browser.output, 'treatment-furniture.json');
  fs.writeFileSync(file, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ file, relatedRooms: report.relatedRooms, carts: report.carts?.length, cartStreaming: report.cartStreaming?.length,
    full: report.full, streamed: report.streamed,
    rebuilt: report.rebuilt, offline: report.offline, images: report.images }, null, 2));
} finally { await browser.close(); }

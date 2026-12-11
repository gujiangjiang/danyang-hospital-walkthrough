import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { browserSession } from '../../shared/browser-session.mjs';
import { installReviewMapProbe } from '../../shared/review-viewpoints.mjs';

async function inspectCart() {
  const h = window.__hospital, b = h.built[0];
  const T = await import('/node_modules/three/build/three.module.js');
  const { rectangle, inPolygon } = await import('/src/scene/spatial/polygons.js');
  const { blocksOpening, openingClearances, footprintsOverlap } = await import('/src/scene/spatial/opening-clearance.js');
  const check = (ok, message) => { if (!ok) throw Error(message); };
  await h.go(1, 4.90, 31.82, 4.37, 30.285, 0, -.45);
  h.scene.updateMatrixWorld(true);
  const cart = b.group.getObjectByName('清创室 · 清创器械车');
  check(cart && !b.group.getObjectByName('清创室 · 清创小推车'), '旧清创物品车未正确替换');
  const frame = cart.getObjectByName('圆角操作台、敷料抽屉与连续护栏');
  const dish = cart.getObjectByName('不锈钢弯盘');
  check(frame && dish && cart.getObjectByName('无针冲洗器与刻度'), '清创操作用品不完整');
  const box = new T.Box3().setFromObject(cart), { x, z } = cart.position;
  const room = b.floor.rooms.find(p => inPolygon(p, x, z));
  const footprint = rectangle(x, z, .96, .62, cart.rotation.y);
  check(Math.abs(box.min.y) < .002 && box.max.y < 1.15, '器械车接地或工作高度异常');
  check(!blocksOpening(footprint, openingClearances(b.floor)), '器械车占用原入口或门扇');
  for (const px of [box.min.x, box.max.x]) for (const pz of [box.min.z, box.max.z])
    check(inPolygon(room, px, pz), '器械车外伸进入墙柱或其他房间');
  const entries = [...new Set([b.collision, b.collision.detail].filter(Boolean)
    .flatMap(collision => [...collision.cells.values()].flat()))];
  check(entries.some(({ bounds: [a, c, A, C] }) => a <= box.min.x + .001 && A >= box.max.x - .001
    && c <= box.min.z + .001 && C >= box.max.z - .001 && A - a < 1.01 && C - c < .7), '碰撞未包含完整推手及锐器盒');
  const placed = [];
  b.group.traverse(o => { if (o.userData.furnitureClearance) placed.push(...o.userData.furnitureClearance.placed); });
  check(placed.some(item => item.name === cart.name), '器械车缺少摆位审计');
  for (const item of placed)
    check(item.name === cart.name || !footprintsOverlap(footprint, item.polygon), '器械车与陈设重叠：' + item.name);
  const casters = [];
  cart.traverse(o => { if (o.userData.cartCaster) casters.push(o); });
  check(casters.length === 4 && casters.filter(o => o.userData.cartCaster.brake).length === 2, '缺少完整双轮脚轮或刹车');
  for (const caster of casters) check(Math.abs(new T.Box3().setFromObject(caster).min.y) < .002, '脚轮没有接地');
  let supportRays = 0;
  const ray = (object, from, direction, reach) => new T.Raycaster(object.localToWorld(new T.Vector3(...from)),
    new T.Vector3(...direction).transformDirection(object.matrixWorld), 0, reach);
  for (const px of [-.262, .262]) for (const pz of [-.192, .192]) for (let y = .19; y <= .86; y += .01) {
    check(ray(cart, [px, y, pz - .035], [0, 0, 1], .07).intersectObject(frame, true).length, '承重立柱存在断点');
    supportRays++;
  }
  for (const [px, pz] of [[-.226, -.120], [-.095, .073], [.173, -.014], [.241, .126]]) {
    const hit = ray(cart, [px, .904, pz], [0, -1, 0], .006).intersectObject(frame, true)[0];
    check(hit && Math.abs(hit.point.y - .9015) < .001, '器械或冲洗用品下方缺少实际台面'); supportRays++;
  }
  const bottom = ray(dish, [0, .060, 0], [0, -1, 0], .065).intersectObject(dish, true)[0];
  const lip = ray(dish, [.093, .060, 0], [0, -1, 0], .065).intersectObject(dish, true)[0];
  check(bottom && lip && lip.point.y - bottom.point.y > .022, '弯盘被实心顶面封住或盆腔过浅');
  let connectedRails = 0;
  // Shared fittings must keep the original treatment carts connected as well.
  for (const world of h.built) world.group.traverse(o => {
    if (!o.userData.treatmentCart && !o.userData.debridementCart) return;
    const rail = o.getObjectByName(o.userData.debridementCart ? '圆角操作台、敷料抽屉与连续护栏' : '双层托盘、双抽屉、护栏与推手');
    for (const px of [-.15, .15]) for (let y = .965; y <= .9901; y += .001)
      check(ray(o, [px, y, -.225], [0, 0, 1], .055).intersectObject(rail, true).length, o.name + '护栏立柱未接合');
    connectedRails++;
  });
  let curtain;
  b.group.traverse(o => {
    if (o.userData.drawCurtain && Math.hypot(o.position.x - 2.5, o.position.z - 30.55) < .01) curtain = o;
  });
  check(curtain, '清创床旁帘缺失');
  try {
    for (const fraction of [0, .5, 1]) {
      curtain.userData.drawCurtain(fraction);
      check(!box.intersectsBox(new T.Box3().setFromObject(curtain)), '器械车与床旁帘重叠');
    }
  } finally { curtain.userData.control.restore(); }
  const route = [[4.90, 31.82], [4.90, 31.15], [4.37, 31.15], [4.0, 31.15], [4.0, 31.75], [4.2585, 32.15], [4.2585, 33.10]];
  const door = b.doors.find(d => Math.hypot(d.x - 4.2585, d.z - 32.7) < .01);
  check(door, '清创室与创伤科原连通门缺失');
  let playerSteps = 0;
  try {
    for (const mode of ['manual', 'auto']) {
      await h.go(1, ...route[0], ...route[1]);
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
        check(Math.hypot(p.x - target[0], p.z - target[1]) < .001, mode + '模式车前操作或进出受阻：' + target);
      }
      player.resetInput();
    }
  } finally { h.player.resetInput(); door.hold = 0; door.update(10, null, 'manual'); }
  return { bounds: [box.min.toArray(), box.max.toArray()], casters: casters.length, brakes: 2, supportRays,
    dishDepth: lip.point.y - bottom.point.y, connectedRails, curtainStates: 3, doorModes: 2, playerSteps };
}

const browser = await browserSession(), report = { images: [] };
const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
try {
  for (const streaming of process.argv.includes('--offline-only') ? [] : [false, true]) {
    await browser.navigate(new URL(streaming ? '' : '?scene=full', origin).href);
    const result = await browser.evaluate(`(${inspectCart})()`);
    report[streaming ? 'streamed' : 'full'] = result;
    if (!streaming) {
      await browser.evaluate('window.__hospital.go(1,4.47,31.20,4.37,30.285,0,-.64)');
      report.images.push(await browser.capture('debridement-cart-front'));
    } else {
      report.rebuilt = await browser.evaluate(`(async()=>{
        const h=window.__hospital,b=h.built[0],before=b.group.getObjectByName('清创室 · 清创器械车');
        await h.go(2,14.83,18.74,14.93,17.22,4.5,-.4);
        if(b.detailRoot)throw Error('器械车未随跨层释放');
        await h.go(1,4.90,31.82,4.37,30.285,0,-.45);
        const after=b.group.getObjectByName('清创室 · 清创器械车');
        if(!after||before.uuid===after.uuid||h.stream.failures.size)throw Error('清创器械车重建失败');
        return {released:true,rebuilt:true};
      })()`);
    }
  }
  await browser.command('Network.enable');
  await browser.command('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  await browser.navigate(new URL('../../../../dist/index.html', import.meta.url).href);
  await browser.evaluate(`(${installReviewMapProbe})([-3.1,-2.75,70.4,49.9])`);
  report.offline = await browser.evaluate(`(async()=>{
    document.getElementById('enter').click();document.getElementById('openGuide').click();document.querySelectorAll('#guideTabs button')[0].click();
    const button=[...document.querySelectorAll('#viewList button')].find(b=>b.querySelector('strong')?.textContent==='清创室');
    if(!button||!button.textContent.includes('清创器械车'))throw Error('离线清创室说明未同步');
    button.closest('details').open=true;button.click();
    await new Promise((resolve,reject)=>{const end=performance.now()+30000;function tick(){
      if(!document.querySelector('[aria-busy="true"]')&&!document.getElementById('guide').open)return resolve();
      if(performance.now()>end)return reject(Error('离线清创室未就绪'));requestAnimationFrame(tick)}tick()});
    return {offline:!navigator.onLine,pose:{...window.__auditMapPose}};
  })()`);
  const yaw = Math.atan2(4.90 - 4.37, 31.82 - 30.285);
  const dx = -(yaw - report.offline.pose.yaw) / (.00217 * 1.32), dy = .49 / (.00217 * 1.32);
  const center = await browser.evaluate(`(()=>{const r=document.getElementById('scene').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  await browser.command('Input.dispatchMouseEvent', { type: 'mousePressed', ...center, buttons: 1, button: 'left', clickCount: 1 });
  await browser.command('Input.dispatchMouseEvent', { type: 'mouseMoved', x: center.x + dx, y: center.y + dy, buttons: 1, button: 'left' });
  await browser.command('Input.dispatchMouseEvent', { type: 'mouseReleased', x: center.x + dx, y: center.y + dy, buttons: 0, button: 'left', clickCount: 1 });
  await browser.evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
  report.offline.facingCart = await browser.evaluate('({...window.__auditMapPose})');
  assert(Math.abs(report.offline.facingCart.yaw - yaw) < .035, '离线普通鼠标转向异常');
  report.images.push(await browser.capture('debridement-cart-offline'));
  assert.equal(report.offline.offline, true); assert.deepEqual(browser.errors, []);
  const file = path.join(browser.output, process.argv.includes('--offline-only') ? 'debridement-cart-offline.json' : 'debridement-cart.json');
  fs.writeFileSync(file, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ file, ...report }, null, 2));
} finally { await browser.close(); }

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { browserSession } from '../../shared/browser-session.mjs';
import { installReviewMapProbe } from '../../shared/review-viewpoints.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const browser = await browserSession();
const poses = [
  ['north-workstation', [3, 13.30, 6.65, 11.70, 7.43, 9, -.42]],
  ['north-treatment', [3, 31.85, 6.45, 30.35, 7.43, 9, -.50]],
  ['main-treatment', [3, 31.50, 16.00, 29.90, 15.04, 9, -.50]],
  ['main-workstation', [3, 50.45, 15.12, 48.90, 16.13, 9, -.42]],
];
const report = { images: [] };
try {
  await browser.navigate(new URL('?scene=full', origin).href);
  report.full = await browser.evaluate(`(async()=>{
    const h=window.__hospital,b=h.built[2],THREE=await import('/node_modules/.vite/deps/three.js');
    const {rectangle}=await import('/src/scene/spatial/polygons.js');
    const {openingClearances,blocksOpening}=await import('/src/scene/spatial/opening-clearance.js');
    const {MOBILE_WORKSTATION_SIZE}=await import('/src/models/equipment/medical/carts/mobile-workstation.js');
    const {TREATMENT_CART_SIZE}=await import('/src/models/equipment/medical/carts/treatment-cart.js');
    const carts=[];b.group.traverse(o=>{if(o.userData.wardCart)carts.push(o)});
    const check=(ok,message)=>{if(!ok)throw Error(message)};
    check(carts.length===4,'走廊应有四辆车');
    check(carts.filter(c=>c.userData.wardCart.type==='workstation').length===2,'应有两辆查房车');
    check(carts.filter(c=>c.userData.wardCart.type==='treatment').length===2,'应有两辆治疗车');
    const allEntries=[...new Set([...b.collision.cells.values()].flat())];
    const clearances=openingClearances(b.floor);
    return carts.map(cart=>{
      const {id,type}=cart.userData.wardCart,box=new THREE.Box3().setFromObject(cart);
      const size=type==='workstation'?MOBILE_WORKSTATION_SIZE:TREATMENT_CART_SIZE;
      const {x,z}=cart.position;
      const footprint=rectangle(x,z,...size,cart.rotation.y);
      check(!blocksOpening(footprint,clearances),id+'遮挡门洞或门扇');
      check(!b.collision.clear(x,z,.05,false),id+'缺失碰撞');
      const matching=allEntries.some(({bounds})=>Math.abs((bounds[0]+bounds[2])/2-x)<.001
        &&Math.abs((bounds[1]+bounds[3])/2-z)<.001&&bounds[2]-bounds[0]>=box.max.x-box.min.x-.001
        &&bounds[3]-bounds[1]>=box.max.z-box.min.z-.001);
      check(matching,id+'碰撞范围未覆盖模型');
      const aisleZ=z<10?6.40:z<15.5?15.88:15.10;
      for(let at=x-1;at<=x+1;at+=.05)check(b.collision.clear(at,aisleZ,.27,false),id+'邻侧通道不能通过');
      for(const other of carts)if(other!==cart)check(cart.position.distanceTo(other.position)>7,id+'与其他车过近');
      let casters=0,brakes=0;const roles=[];
      cart.traverse(o=>{if(o.userData.cartCaster){casters++;if(o.userData.cartCaster.brake)brakes++}
        if(o.userData.computerPeripheral)roles.push(o.userData.computerPeripheral)});
      check(casters===4&&brakes===2,id+'脚轮或刹车不完整');
      check(Math.abs(box.min.y-9)<.002,id+'脚轮没有落地');
      if(type==='workstation')for(const role of ['host','keyboard','mouse','mousepad'])check(roles.includes(role),id+'缺少'+role);
      return {id,type,casters,brakes,aisleClear:true,doorsClear:true,bounds:[box.min.toArray(),box.max.toArray()]};
    });
  })()`);
  for (const [name, pose] of poses) {
    await browser.evaluate(`window.__hospital.go(...${JSON.stringify(pose)})`);
    report.images.push(await browser.capture(`corridor-cart-${name}`));
  }
  await browser.navigate(origin);
  report.streaming = [];
  for (const [id, pose] of poses) {
    report.streaming.push(await browser.evaluate(`(async()=>{
      const h=window.__hospital;await h.go(...${JSON.stringify(pose)});
      const find=()=>{let cart;h.built[2].group.traverseVisible(o=>{if(o.userData.wardCart?.id===${JSON.stringify(id)})cart=o});return cart};
      const before=find();if(!before)throw Error('按需加载缺车：'+${JSON.stringify(id)});
      await h.go(2,4.9,36.2,1.9,38.4,4.5,-.12);
      if(before.parent?.parent)throw Error('跨层后走廊设备未卸载');
      await h.go(...${JSON.stringify(pose)});const after=find();
      if(!after||after.uuid===before.uuid)throw Error('返回后走廊设备未重建');
      if(h.stream.failures.size)throw Error('走廊设备加载失败');
      return {id:${JSON.stringify(id)},unloaded:true,rebuilt:true};
    })()`));
  }
  const views = await browser.evaluate('window.__hospital.built[2].floor.views');
  await browser.command('Network.enable');
  await browser.command('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  await browser.navigate(new URL('../../../../dist/index.html', import.meta.url).href);
  await browser.evaluate(`(${installReviewMapProbe})([-3.1,-2.75,70.4,49.9]);document.getElementById('enter').click()`);
  report.offline = [];
  for (const name of ['病区移动查房车', '病区护士治疗车']) {
    const view = views.find(v => v.name === name);
    assert(view);
    report.offline.push(await browser.evaluate(`(async()=>{
      document.getElementById('openGuide').click();document.querySelectorAll('#guideTabs button')[2].click();
      const button=[...document.querySelectorAll('#viewList button')].find(b=>b.querySelector('strong')?.textContent===${JSON.stringify(name)});
      if(!button)throw Error('离线地图缺少走廊设备观察点');button.closest('details').open=true;button.click();
      return new Promise((resolve,reject)=>{const end=performance.now()+30000;function tick(){const p=window.__auditMapPose;
        if(p&&Math.hypot(p.x-${view.x},p.z-${view.z})<.02&&!document.querySelector('[aria-busy="true"]')&&!document.getElementById('guide').open)return resolve({name:${JSON.stringify(name)},pose:p});
        if(performance.now()>end)return reject(Error('离线设备观察点未就绪'));requestAnimationFrame(tick)}tick()});
    })()`));
    report.images.push(await browser.capture(`corridor-cart-offline-${name === '病区移动查房车' ? 'workstation' : 'treatment'}`));
  }
  assert.equal(await browser.evaluate('navigator.onLine'), false);
  assert.deepEqual(browser.errors, []);
  const file = path.join(browser.output, 'corridor-carts.json');
  fs.writeFileSync(file, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ file, carts: report.full.length, streaming: report.streaming.length, offline: report.offline.length, images: report.images }, null, 2));
} finally { await browser.close(); }

import assert from 'node:assert/strict';
import { browserSession } from '../../shared/browser-session.mjs';
import { installReviewMapProbe } from '../../shared/review-viewpoints.mjs';

const mobile = process.argv.includes('--touch');
const renovationNotice = '装修中，区域暂未开放';
const browser = await browserSession({ mobile });
try {
  await browser.command('Network.enable');
  await browser.command('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await browser.navigate(new URL('../../../../dist/index.html', import.meta.url).href);
  assert.equal(await browser.evaluate('typeof window.__hospital'), 'undefined');
  await browser.evaluate(`(${installReviewMapProbe})([-3.1,-2.75,70.4,49.9]);document.getElementById('enter').click()`);
  const wait = ms => browser.evaluate(`new Promise(resolve=>setTimeout(resolve,${ms}))`);
  const pose = () => browser.evaluate('({...__auditMapPose})');
  const angle = (a,b) => Math.atan2(Math.sin(a-b),Math.cos(a-b));
  const mouse = (type,x,y,buttons) => browser.command('Input.dispatchMouseEvent',{type,x,y,buttons,button:'left',clickCount:Number(type!=='mouseMoved')});
  const drag = async dx => {
    const { x, y } = await browser.evaluate(`(() => { const b=document.getElementById('scene').getBoundingClientRect(); return {x:b.x+b.width/2,y:b.y+b.height/2}; })()`);
    if (mobile) {
      const point = { x, y, id: 1, radiusX: 1, radiusY: 1, force: 1 };
      await browser.command('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
      await browser.command('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...point, x: x + dx }] });
      await browser.command('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else {
      await mouse('mousePressed', x, y, 1); await wait(35);
      await mouse('mouseMoved', x + dx, y, 1); await wait(35);
      await mouse('mouseReleased', x + dx, y, 0);
    }
  };
  const turn = async yaw => {
    const dx=-angle(yaw,(await pose()).yaw)/(.00217*(mobile?1.72:1.32));
    if(Math.abs(dx)<1)return;
    const count=Math.max(1,Math.ceil(Math.abs(dx)/(mobile?125:440)));
    for(let i=0;i<count;i++) await drag(dx/count);
    await wait(140);
    assert(Math.abs(angle(yaw,(await pose()).yaw))<.035,'离线转向异常');
  };
  const key = type => browser.command('Input.dispatchKeyEvent',{type,key:'w',code:'KeyW',windowsVirtualKeyCode:87});
  const walk = async target => {
    for(let i=0;i<28;i++) {
      const p=await pose(),distance=Math.hypot(p.x-target[0],p.z-target[1]);
      if(distance<.075)return;
      await turn(Math.atan2(p.x-target[0],p.z-target[1]));
      await key('keyDown');
      try{await wait(Math.min(1050,distance/1.72*890+45))}finally{await key('keyUp')}
      await wait(130);
    }
    throw Error('离线行走受阻 '+target+' '+JSON.stringify(await pose()));
  };
  const view = async (name,x,z) => browser.evaluate(`(async()=>{
    document.getElementById('openGuide').click();document.querySelector('#guideTabs button').click();
    [...document.querySelectorAll('#viewList button')].find(b=>b.querySelector('strong')?.textContent===${JSON.stringify(name)}).click();
    const end=performance.now()+30000;
    while(document.getElementById('guide').open||document.getElementById('scene').hasAttribute('aria-busy')||Math.hypot(__auditMapPose.x-${x},__auditMapPose.z-${z})>.05){
      if(performance.now()>end)throw Error('离线观察点未到达');await new Promise(requestAnimationFrame);
    }
  })()`);
  const interact = async text => browser.evaluate(`(async()=>{
    const end=performance.now()+10000;
    while(document.getElementById('interact').hidden||!document.getElementById('interactText').textContent.includes(${JSON.stringify(text)})){
      if(performance.now()>end)throw Error('离线交互未出现：'+${JSON.stringify(text)}+' / '+document.getElementById('interactText').textContent);
      await new Promise(requestAnimationFrame);
    }
    document.getElementById('interact').click();
  })()`);
  const ride = async (floor, checkMotion = false) => {
    await interact('选择楼层');
    await browser.evaluate(`(()=>{const button=document.querySelector('#liftButtons [data-floor="${floor}"]');
      if(!button||button.getAttribute('aria-disabled')==='true')throw Error('离线选层被锁定');button.click()})()`);
    if (checkMotion) {
      await browser.evaluate(`new Promise((resolve,reject)=>{
        const end=performance.now()+10000;
        function check(){if(document.getElementById('roomText').textContent.includes('前往'))return resolve();
          if(performance.now()>end)return reject(Error('离线乘梯没有开始'));requestAnimationFrame(check)}check();
      })`);
      const before = await pose();
      await turn(before.yaw + .22);
      const looked = await pose();
      assert(Math.abs(angle(looked.yaw, before.yaw)) > .15, '离线乘梯行驶中不能转头');
      await key('keyDown');try{await wait(450)}finally{await key('keyUp')}
      const moved = await pose();
      assert(Math.hypot(moved.x-looked.x,moved.z-looked.z)>.025, '离线行驶中不能在厢内走动');
      await interact('查看楼层');
      assert(await browser.evaluate('document.getElementById("lift").open'), '离线行驶中不能查看面板');
      assert((await browser.evaluate('document.getElementById("liftSubtitle").textContent')).includes('正在前往'), '离线运行面板误显示为停靠');
      await browser.evaluate('document.querySelector("#lift [data-close]").click()');
    }
    await browser.evaluate(`(async()=>{
      const end=performance.now()+55000;
      while(document.getElementById('levelBadge').textContent!==${JSON.stringify(floor===0?'B1':floor+'F')}||document.getElementById('roomText').textContent.includes('前往')){
        if(performance.now()>end)throw Error('离线乘梯未到达');await new Promise(requestAnimationFrame);
      }
    })()`);
  };
  await view('病员电梯厅',40.2,10.742);
  await walk([41.65,11.045]);await turn(-Math.PI/2);
  await interact('DT3');
  await walk([44.20,11.045]);
  await ride(16, true);
  await walk([42.45,11.045]);await walk([40.705,13.60]);await turn(Math.PI);
  await interact(renovationNotice);
  assert.equal(await browser.evaluate('document.getElementById("toast").textContent'), renovationNotice);
  await key('keyDown');try{await wait(700)}finally{await key('keyUp')}
  assert((await pose()).z<14.10,'离线锁定门可穿越');
  const screenshots=[await browser.capture('transport-offline-16F-locked-exit')];
  await browser.evaluate(`document.getElementById('openGuide').click()`);
  assert((await browser.evaluate('document.getElementById("guideLevel").textContent')).startsWith('16F'));
  await browser.evaluate(`document.getElementById('guide').close()`);
  await walk([42.45,11.045]);await turn(-Math.PI/2);await interact('DT3');await walk([44.20,11.045]);
  await ride(0);await walk([42.45,11.045]);
  screenshots.push(await browser.capture('transport-offline-B1-lobby'));
  await turn(-Math.PI/2);await interact('DT3');await walk([44.20,11.045]);await ride(1);
  if (!process.argv.includes('--elevators-only')) {
    await view('急诊药房取药窗口',9.15,6.92);
    for(const p of [[8.19,5.96],[8.19,5.36],[9.03,4.64],[10.939,3.65],[10.939,2.0],[11.15,2.0]])await walk(p);
    for(let floor=1;floor<4;floor++) {
      for(const p of [[15.67,2.0],[15.67,.69],[11.12,.69]])await walk(p);
      if(floor<3)await walk([11.12,2.0]);
    }
    assert.equal(await browser.evaluate('document.getElementById("levelBadge").textContent'),'4F');
    await walk([10.94,2.04]);await walk([10.94,3.34]);
    await walk([11.68,4.90]);await turn(Math.PI);await interact(renovationNotice);
    screenshots.push(await browser.capture('transport-offline-LT2-4F'));
  }
  assert.deepEqual(browser.errors,[]);
  console.log(JSON.stringify({offline:true,mobile:process.argv.includes('--touch'),elevator:'DT3',rides:['1F→16F','16F→B1','B1→1F'],motion:'行驶中转头、厢内走动及查看楼层面板',stair:process.argv.includes('--elevators-only')?null:'LT2 1F→4F',screenshots}));
}finally{await browser.close()}

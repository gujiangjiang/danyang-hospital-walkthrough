import assert from 'node:assert/strict';
import { browserSession } from '../../shared/browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const results = [];

for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  try {
    for (const streaming of [false, true]) {
      await browser.navigate(new URL(streaming ? '' : '?scene=full', origin).href);
      const setup = await browser.evaluate(`(async () => {
        const h = window.__hospital, THREE = await import('/node_modules/three/build/three.module.js');
        const assert = (ok, message) => { if (!ok) throw Error(message); };
        const park = (car, floor) => {
          if (car.floor !== floor || car.door < .99) assert(car.request(floor), car.id + ' 拒绝停靠 ' + floor + 'F');
          for (let i = 0; i < 300 && !(car.floor === floor && car.state === 'open' && car.door > .99); i++)
            car.update(.5, -10, { x: 0, z: 0 }, () => {});
          assert(car.floor === floor && car.state === 'open' && car.door > .99, car.id + ' 未在 ' + floor + 'F 开门');
        };

        const { checkElevatorMotionGeometry, checkElevatorOpenReveals, checkElevatorDoorTracking } = await import('/scripts/checks/spaces/public/check_elevator_motion_geometry.mjs');
        const { MAT } = await import('/src/render/materials/palette.js');
        const { finish } = await import('/src/render/materials/finishes.js');
        const { landings, doorRays, landingRays } = checkElevatorMotionGeometry(h, THREE);
        const openReveals = h.stream ? null : checkElevatorOpenReveals(h, THREE,
          [MAT.wall, MAT.concrete, finish.cladding, finish.panel, finish.skirting, finish.columnGuard, finish.facadeStone]);
        const doorTracking = checkElevatorDoorTracking(h, THREE);

        // Start a real passenger ride. Pointer, movement and panel input must
        // keep working through closing, travel and the eventual open landing.
        const car = h.lifts.cars.find(item => item.id === 'JZ1');
        park(car, 4);
        await h.go(4, car.x - car.nx * .68, car.z - car.nz * .68,
          car.x + car.nx * .5, car.z + car.nz * .5, 13.5);
        h.ui.elevator(car);
        const button = document.querySelector('#liftButtons [data-floor="1"]');
        assert(button, '轿厢内缺少1F选层按钮');
        button.click();
        await new Promise((resolve, reject) => {
          const start = performance.now();
          const frame = () => {
            if (car.state === 'travel' && car.time > .1) { car.duration = 7; return resolve(); }
            if (performance.now() - start > 10000) return reject(Error('JZ1未开始实际乘梯：' + car.state));
            requestAnimationFrame(frame);
          };
          frame();
        });
        await new Promise(requestAnimationFrame);
        h.scene.updateMatrixWorld(true);
        h.camera.updateMatrixWorld(true);
        const panelPoints = () => {
          car.cabin.updateWorldMatrix(true, true); h.camera.updateMatrixWorld(true);
          return car.innerPanels.map(({ mesh }) => mesh.getWorldPosition(new THREE.Vector3()).project(h.camera));
        };
        const baseline = panelPoints(), started = performance.now(), startY = car.y;
        let cameraDrift = 0, motionSamples = 0;
        await new Promise((resolve, reject) => {
          function frame() {
            if (car.state !== 'travel') return reject(Error('内门板跟随检查期间电梯提前到站'));
            panelPoints().forEach((point, index) => {
              cameraDrift = Math.max(cameraDrift, Math.hypot(point.x-baseline[index].x, point.y-baseline[index].y));
            });
            motionSamples++;
            if (performance.now()-started > 650) return resolve();
            requestAnimationFrame(frame);
          }
          requestAnimationFrame(frame);
        });
        assert(cameraDrift < 1e-6, '实际乘梯时内门板在画面中上下移动');
        assert(Math.abs(car.y-startY) > .1, '实际乘梯时没有发生升降');
        return { landings, doorRays, landingRays, openReveals, doorTracking, cameraDrift, motionSamples, car: car.id, target: car.stop, y: car.y,
          yaw: h.player.yaw, x: h.player.position.x, z: h.player.position.z };
      })()`);

      const bounds = await browser.evaluate(`(() => { const b=document.getElementById('scene').getBoundingClientRect(); return {x:b.x+b.width/2,y:b.y+b.height/2}; })()`);
      if (mobile) {
        await browser.command('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...bounds, id: 1, radiusX: 1, radiusY: 1, force: 1 }] });
        await browser.command('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...bounds, x: bounds.x + 90, y: bounds.y + 28, id: 1, radiusX: 1, radiusY: 1, force: 1 }] });
        await browser.command('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else {
        await browser.command('Input.dispatchMouseEvent', { type: 'mousePressed', x: bounds.x, y: bounds.y, button: 'left', buttons: 1 });
        await browser.command('Input.dispatchMouseEvent', { type: 'mouseMoved', x: bounds.x + 90, y: bounds.y + 28, button: 'left', buttons: 1 });
        await browser.command('Input.dispatchMouseEvent', { type: 'mouseReleased', x: bounds.x + 90, y: bounds.y + 28, button: 'left', buttons: 0 });
      }
      if (mobile) {
        const button = await browser.evaluate(`(() => { const b=document.querySelector('[data-move="KeyW"]').getBoundingClientRect(); return {x:b.x+b.width/2,y:b.y+b.height/2}; })()`);
        await browser.command('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...button, id: 2, radiusX: 1, radiusY: 1, force: 1 }] });
        await new Promise(resolve => setTimeout(resolve, 240));
        await browser.command('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else {
        await browser.command('Input.dispatchKeyEvent', { type: 'keyDown', key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87 });
        await new Promise(resolve => setTimeout(resolve, 180));
        await browser.command('Input.dispatchKeyEvent', { type: 'keyUp', key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87 });
      }
      const during = await browser.evaluate(`(() => {
        const h=window.__hospital,c=h.lifts.cars.find(item=>item.id==='JZ1');
        return { yaw:h.player.yaw, pitch:h.player.pitch, x:h.player.position.x, z:h.player.position.z,
          state:c.state };
      })()`);
      const delta = Math.atan2(Math.sin(during.yaw - setup.yaw), Math.cos(during.yaw - setup.yaw));
      assert.ok(Math.abs(delta) > .08, `${mobile ? '触屏' : '桌面'}电梯行驶中无法转头`);
      assert.ok(Math.hypot(during.x - setup.x, during.z - setup.z) > .02, '行驶中不能在轿厢内走动');
      assert.equal(during.state, 'travel', '转头或移动输入中断了乘梯');

      if (mobile) await browser.evaluate(`document.getElementById('interact').click()`);
      else {
        await browser.command('Input.dispatchKeyEvent', { type: 'keyDown', key: 'e', code: 'KeyE', windowsVirtualKeyCode: 69 });
        await browser.command('Input.dispatchKeyEvent', { type: 'keyUp', key: 'e', code: 'KeyE', windowsVirtualKeyCode: 69 });
      }
      const panel = await browser.evaluate(`(() => {
        const dialog=document.getElementById('lift');
        const value={open:dialog.open,subtitle:document.getElementById('liftSubtitle').textContent};
        dialog.querySelector('[data-close]').click(); return value;
      })()`);
      assert.equal(panel.open, true, '行驶中不能查看楼层面板');
      assert.ok(panel.subtitle.includes('正在前往 1F'), '运行中面板错误显示为停靠');

      const confined = await browser.evaluate(`(() => {
        const h=window.__hospital,c=h.lifts.cars.find(item=>item.id==='JZ1'),p=h.player.position;
        for (const towardDoor of [false,true]) {
          h.player.yaw=Math.atan2(c.nx,c.nz)+(towardDoor?Math.PI:0);
          h.player.keys.add('KeyW'); h.player.keyDeadline=Infinity;
          for(let i=0;i<140;i++)h.player.update(.025,c.navigation,false);
          h.player.resetInput();
          if(!c.inside(p.x,p.z)) throw Error('行驶中走出了轿厢');
        }
        return {inside:c.inside(p.x,p.z),heightError:Math.abs(p.y-c.y)};
      })()`);
      assert.equal(confined.inside, true);
      assert.ok(confined.heightError < .001, '厢内走动改变了乘梯高度');

      const arrival = await browser.evaluate(`new Promise((resolve,reject)=>{
        const h=window.__hospital,c=h.lifts.cars.find(item=>item.id==='JZ1'),end=performance.now()+10000;
        function frame(){if(c.floor===1&&c.state==='open'&&c.door>.99)return resolve({floor:c.floor,state:c.state,door:c.door});
          if(performance.now()>end)return reject(Error('JZ1没有完成行驶或开门'));
          requestAnimationFrame(frame)} frame();
      })`);
      assert.equal(arrival.floor, 1);
      assert.deepEqual(browser.errors, []);
      results.push({ mobile, streaming, setup, during, yawDelta: delta, panel, confined, arrival });
    }
  } finally { await browser.close(); }
}

console.log(JSON.stringify(results));

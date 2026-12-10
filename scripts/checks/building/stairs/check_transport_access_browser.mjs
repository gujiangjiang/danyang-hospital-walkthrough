import assert from 'node:assert/strict';
import { browserSession } from '../../shared/browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const results = [];
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  try {
    for (const streaming of [false, true]) {
      await browser.navigate(new URL(streaming ? '' : '?scene=full', origin).href);
      const result = await browser.evaluate(`(async () => {
        const h = __hospital, T = await import('/node_modules/three/build/three.module.js');
        const stairs = (await import('/src/data/config/stairs.json')).default;
        const { activateAction } = await import('/src/interaction/actions/activate.js');
        const { nearestAction } = await import('/src/interaction/actions/nearest-action.js');
        const assert = (ok, message) => { if (!ok) throw Error(message); };
        const next = () => new Promise(requestAnimationFrame);
        const stats = { frames: h.frames.length, doors: 0, landings: 0, doorwaySteps: 0, rides: 0, maps: 0, callPanels: 0 };
        const walk = (world, x, z) => {
          const p = h.player.position, distance = Math.hypot(p.x - x, p.z - z), count = Math.ceil(distance / .025);
          h.player.yaw = Math.atan2(p.x - x, p.z - z);
          h.player.keys.add('KeyW'); h.player.keyDeadline = Infinity;
          for (let i = 0; i < count; i++) {
            h.player.speed = 1.72;
            h.player.update(distance / count / 1.72, h.staircases.navigation(world, p), false);
            stats.doorwaySteps++;
          }
          h.player.resetInput();
          assert(Math.hypot(p.x - x, p.z - z) < .003, world.floor.id+'F 厅门行走受阻 '+[p.x,p.z]+' → '+[x,z]);
        };
        const park = (car, floor) => {
          assert(car.request(floor), car.id+' 拒绝停靠 '+floor);
          for (let i = 0; i < 500 && !(car.floor === floor && car.state === 'open'); i++)
            car.update(.5, -10, {x:0,z:0}, () => {});
          assert(car.floor === floor && car.door === 1, car.id+' 停靠未开门');
        };
        // Every newly accessible landing: closed-door collision, clear aperture,
        // physical threshold and call panel, then actual movement both ways.
        for (const car of h.lifts.cars) for (const world of h.frames.filter(w => car.canRide(w.floor.id))) {
          const floor = world.floor.id;
          park(car, floor);
          await h.go(floor, car.x+car.nx*.85, car.z+car.nz*.85, car.x, car.z);
          car.door = 0;
          assert(!world.collision.clear(car.x, car.z), car.id+' '+floor+'F 关闭厅门可穿过');
          car.door = 1; car.hold = 30;
          walk(world, car.x-car.nx*.90, car.z-car.nz*.90);
          walk(world, car.x+car.nx*.85, car.z+car.nz*.85);
          h.scene.updateMatrixWorld(true);
          const below = new T.Raycaster(new T.Vector3(car.x, world.floor.y+.04, car.z), new T.Vector3(0,-1,0),0,.10)
            .intersectObjects([world.group,car.cabin],true)[0];
          assert(below && Math.abs(below.point.y-world.floor.y)<.04, car.id+' '+floor+'F 门槛缺少承托');
          const landing = car.landings.find(l=>l.floor===floor), call = landing.call;
          assert(call, car.id+' '+floor+'F 缺少呼梯按钮');
          const hit = new T.Raycaster(call.clone().add(new T.Vector3(car.nx*.12,0,car.nz*.12)),
            new T.Vector3(-car.nx,0,-car.nz),0,.13).intersectObject(world.group,true)[0];
          assert(hit && hit.point.distanceTo(call)<.025,car.id+' '+floor+'F 呼梯按钮被墙遮挡');
          stats.callPanels++; stats.landings++;
        }
        for (const world of h.frames) {
          for (const door of world.floor.doors.filter(door => door.locked)) {
            const x=(door.a[0]+door.b[0])/2,z=(door.a[1]+door.b[1])/2;
            assert(!world.collision.clear(x,z), world.floor.id+'F 出口门没有碰撞');
            const control=world.exhibits.find(c=>c.type==='lockedDoor'&&Math.hypot(c.x-x,c.z-z)<.01);
            assert(control, world.floor.id+'F 出口缺少锁定交互');
            const p={x:x+door.normal[0]*.65,z:z+door.normal[1]*.65,y:world.floor.y};
            assert(world.collision.clear(p.x,p.z),world.floor.id+'F 出口前没有站立空间');
            const target=nearestAction(world,world.floor.id,{position:p,yaw:Math.atan2(door.normal[0],door.normal[1])},h.lifts,'auto');
            assert(target===control,world.floor.id+'F 自动模式缺少锁定提示');
            for(const mode of ['auto','manual']) {
              let message;
              activateAction(control,{floor:world.floor.id,doorMode:mode,ui:{toast:m=>message=m},sound:()=>{}});
              assert(message==='装修中，区域暂未开放'&&!world.collision.clear(x,z),'未开放区域的提示或出口碰撞错误');
            }
            stats.doors++;
          }
          for (const room of world.floor.districts.filter(room=>room.kind==='spare'))
            assert(!world.collision.clear(room.x,room.z),'未开放备用房间可进入');
          h.ui.guide(world.floor.id);
          assert(document.getElementById('guideLevel').textContent.startsWith(world.floor.id?world.floor.id+'F':'B1'),'框架地图楼层错误');
          h.ui.closeGuide(); stats.maps++;
        }
        const wait = async (test, car, message) => {
          const end=performance.now()+25000;
          while(!test()) {
            // Keep the real app ride/arrival flow, compressing only travel time.
            if(car.state==='travel')car.duration=Math.min(car.duration,.45);
            if(performance.now()>end)throw Error(message);
            await next();
          }
          await next();
        };
        for(const car of h.lifts.cars) {
          park(car,1);
          await h.go(1,car.x-car.nx*.90,car.z-car.nz*.90,car.x,car.z);
          for(const floor of [car.stops.at(-1),...(car.canRide(0)?[0]:[]),1]) {
            h.ui.elevator(car);
            const buttons=[...document.querySelectorAll('#liftButtons [data-floor]')];
            assert(buttons.every(b=>b.getAttribute('aria-disabled')!=='true'),'停靠楼层仍被UI锁定');
            assert(JSON.stringify(buttons.map(b=>+b.dataset.floor))===JSON.stringify(car.stops),'停靠表与UI不一致');
            buttons.find(b=>+b.dataset.floor===floor).click();
            await wait(()=>!document.getElementById('lift').open&&car.floor===floor&&car.door>.95
              &&Math.abs(h.player.position.y-(floor-1)*4.5)<.001,car,car.id+' 未实际到达 '+floor+'F');
            assert(document.getElementById('levelBadge').textContent===(floor===0?'B1':floor+'F'),'到达后位置栏未更新');
            const world=h.worlds.get(floor);
            walk(world,car.x+car.nx*.85,car.z+car.nz*.85);
            if(world.floor.structure) {
              h.ui.guide();
              assert(document.getElementById('guideLevel').textContent.startsWith(floor?floor+'F':'B1'),'到达后的当前地图错误');
              h.ui.closeGuide();
              document.getElementById('overviewToggle').click();
              assert(document.body.classList.contains('floor-overview'),'交通区不能切换俯视');
              assert(world.group.visible&&world.group.parent.visible,'俯视隐藏了当前楼层');
              document.getElementById('overviewToggle').click();
            }
            car.request(floor); await wait(()=>car.door>.95,car,'返程前呼梯不开门');
            walk(world,car.x-car.nx*.90,car.z-car.nz*.90);
            stats.rides++;
          }
        }
        if(${streaming}) {
          const {checkStreamNavigation}=await import('/scripts/checks/runtime/check_stream_navigation.mjs');
          stats.navigation=await checkStreamNavigation(h,stairs);
        } else {
          const {checkStairTravel,checkLandingEnclosureJoints}=await import('/scripts/checks/building/stairs/check_stair_travel.mjs');
          stats.navigation=checkStairTravel(h,T,stairs);
          stats.landingsGeometry=checkLandingEnclosureJoints(h,T,stairs);
        }
        const {checkTransportComponents}=await import('/scripts/checks/building/stairs/check_transport_components.mjs');
        const {checkStairGround}=await import('/scripts/checks/building/stairs/check_stair_travel.mjs');
        stats.components=await checkTransportComponents(h,T);
        stats.stairGround=await checkStairGround(h,T,stairs);
        h.player.resetInput();
        assert(stats.frames===14&&stats.landings===93&&stats.doors===97&&stats.rides===18,'交通专项覆盖不足 '+JSON.stringify(stats));
        return stats;
      })()`);
      results.push({ mobile, streaming, ...result });
    }
    assert.deepEqual(browser.errors, []);
  } finally { await browser.close(); }
}
console.log(JSON.stringify(results));

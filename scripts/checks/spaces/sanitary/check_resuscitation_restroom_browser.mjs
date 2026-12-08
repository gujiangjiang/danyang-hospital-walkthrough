import assert from 'node:assert/strict';
import { browserSession } from '../../shared/browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const results = [];
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  try {
    for (const streaming of [false, true]) {
      await browser.navigate(streaming ? origin : new URL('?scene=full', origin).href);
      const result = await browser.evaluate(`(async () => {
        const h = window.__hospital, T = await import('/node_modules/three/build/three.module.js');
        const { inPolygon } = await import('/src/scene/spatial/polygons.js');
        const layouts = (await import('/src/spaces/restrooms/private-layouts.json')).default;
        const { checkPrivateRestrooms } = await import('/scripts/checks/spaces/sanitary/check_private_restrooms.mjs');
        const assert = (ok, message) => { if (!ok) throw new Error(message); };
        const result = { privateRooms: 0, unsignedDoors: 0, wallTiles: 0, walkingSteps: 0 };
        for (const id of [1, 3]) {
          const layout = layouts.find(room => room.floor === id && room.noDoorSign), world = h.built[id - 1];
          await h.go(id, ...layout.anchor, layout.anchor[0] + 1, layout.anchor[1]);
          const checked = checkPrivateRestrooms(h, T, [layout], inPolygon);
          result.privateRooms += checked.rooms;
          const tiles = [], signs = [], accessories = [];
          world.group.traverse(o => {
            if (o.userData.bathroomFinish?.name === layout.name) tiles.push(o);
            if (o.userData.sign) signs.push(o);
            if (o.userData.privateRestroomAccessories?.id === layout.id) accessories.push(o);
            assert(o.userData.restroomBlade?.id !== 'resuscitation-restroom', '内部卫生间残留公共侧牌');
          });
          assert(tiles.length === 1 && tiles[0].userData.bathroomFinish.panels >= 4, '内部卫生间缺少完整墙砖');
          result.wallTiles += tiles[0].userData.bathroomFinish.panels;
          for (const [x, z] of layout.entries) {
            const door = world.doors.find(d => Math.hypot(d.x - x, d.z - z) < .02);
            assert(door?.label.includes(layout.name), '原CAD内连门缺失或房间归属错误');
            assert(!signs.some(o => { const p = o.getWorldPosition(new T.Vector3());
              return Math.hypot(p.x - x, p.z - z) < .65; }), '内部卫生间门口残留挂牌');
            result.unsignedDoors++;
          }
          if (id !== 1) continue;
          const district = world.floor.districts.find(r => r.privateRestroom === layout.id);
          assert(world.floor.washbasins.filter(b => inPolygon(district.poly, ...b.at)).length === 1, '原图北墙洗手盆丢失');
          assert(accessories.length === 1, '缺少镜子及地漏');
          const buffer = world.floor.districts.find(r => r.name === '缓冲');
          assert(buffer?.poly && !inPolygon(buffer.poly, ...layout.anchor), '缓冲间与卫生间分区未分开');
          const doors = world.doors.filter(d => layout.entries.some(([x,z]) => Math.hypot(d.x-x,d.z-z) < .02));
          const paths = [[[15.12,13.07],[16.13,13.07],[17.60,13.07]], [[19.20,13.16],[20.00,13.16]]];
          for (const mode of ['manual','auto']) for (const route of paths) {
            await h.go(1, ...route[0], ...route[1], 0);
            for (const target of [...route.slice(1), ...route.slice(0,-1).reverse()]) {
              const player = h.player, p = player.position;
              for (let i = 0; i < 1500 && Math.hypot(p.x-target[0],p.z-target[1]) > .001; i++) {
                const remaining = Math.hypot(p.x-target[0],p.z-target[1]);
                player.yaw = Math.atan2(p.x-target[0],p.z-target[1]);
                player.keys.add('KeyW'); player.keyDeadline = Infinity; player.speed = 1.72;
                const dt = Math.min(.025,remaining)/1.72;
                if (mode === 'manual') for (const door of doors)
                  if (Math.hypot(p.x-door.x,p.z-door.z) < 1.7 && door.canReach(p)) door.activate();
                for (const door of world.doors) door.update(dt,p,mode);
                player.update(dt,world.collision,false); result.walkingSteps++;
              }
              player.resetInput();
              assert(Math.hypot(p.x-target[0],p.z-target[1]) < .001, mode+'内连门实际行走受阻：'+target+' / '+p.x+','+p.z);
            }
          }
        }
        h.player.resetInput();
        return result;
      })()`);
      results.push({ mobile, streaming, ...result });
    }
    assert.deepEqual(browser.errors, []);
  } finally { await browser.close(); }
}
console.log(JSON.stringify(results));

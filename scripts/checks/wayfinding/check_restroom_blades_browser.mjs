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
        const h = window.__hospital, T = await import('/node_modules/three/build/three.module.js');
        const { RESTROOMS, restroomAtDoor } = await import('/src/spaces/restrooms/public-layouts.js');
        const { checkRestroomSigns } = await import('/scripts/checks/wayfinding/check_restroom_signs.mjs');
        const result = { blades: 0, publicRooms: 0, accessibleGroups: 0, eyeRays: 0, leafClearanceRays: 0, backingRays: 0 };
        for (const world of h.built) {
          await h.go(world.floor.id, 7.4, 10.5, 6, 10.5);
          const blades = []; world.group.traverse(o => { if (o.userData.restroomBlade) blades.push(o); });
          const covered = new Set();
          for (const blade of blades) {
            const data = blade.userData.restroomBlade;
            const centre = blade.getWorldPosition(new T.Vector3()), wallNormal = blade.getWorldDirection(new T.Vector3());
            await h.go(world.floor.id, centre.x + wallNormal.x * 1.2, centre.z + wallNormal.z * 1.2, centre.x, centre.z);
            const rooms = data.rooms.map(id => RESTROOMS[world.floor.id].find(room => room.id === id));
            if (rooms.some(room => !room) || rooms.some(room => covered.has(room.id))) throw new Error('侧牌关联重复或非公共用房');
            rooms.forEach(room => covered.add(room.id));
            if (centre.y - world.floor.y - data.height / 2 < 2.30
              || centre.y - world.floor.y + data.height / 2 > world.floor.ceiling - .05) throw new Error('侧牌净高不足');
            const accessible = rooms.find(room => room.type === 'accessible');
            if (Boolean(accessible) !== data.accessible || data.icons.includes('accessible') !== Boolean(accessible))
              throw new Error('无障碍图形与实际公共用房不符');
            if (accessible) {
              if (!rooms.some(room => room.type === 'men') || !rooms.some(room => room.type === 'women')
                || Math.min(...accessible.entries.map(([x,z]) => Math.hypot(centre.x-x,centre.z-z))) > 1.4)
                throw new Error('成组侧牌未设于无障碍入口附近');
              result.accessibleGroups++;
            }
            const faces = [];
            blade.traverse(o => { if (o.geometry?.type === 'PlaneGeometry') faces.push(o); });
            if (faces.length !== 2 || faces[0].material !== faces[1].material) throw new Error('缺少一致的双面印刷');
            const nearby = world.doors.filter(door => Math.hypot(door.x-centre.x,door.z-centre.z) < 1.8);
            for (const state of [0, .5, 1]) {
              for (const door of nearby) {
                door.hold = 0; door.update(1, null, 'manual');
                if (state) { door.activate(); door.update(state / 2.6, null, 'manual'); }
              }
              h.scene.updateMatrixWorld(true);
              for (const face of faces) {
                const normal = face.getWorldDirection(new T.Vector3());
                if (Math.abs(normal.dot(wallNormal)) > .001) throw new Error('侧牌未垂直墙面');
                if (!face.material.map?.image?.getContext) throw new Error('侧牌缺少实际印刷纹理');
                const approach = face.getWorldPosition(new T.Vector3()).addScaledVector(normal, 1.2).addScaledVector(wallNormal, .24);
                approach.y = world.floor.y + 1.65;
                for (const x of [-.45, 0, .45]) for (const y of [-.45, 0, .45]) {
                  const p = face.localToWorld(new T.Vector3(data.width*x,data.height*y,.0001));
                  const eye = state ? p.clone().addScaledVector(normal, .05) : approach;
                  // Closed-door views use human eye height. During movement, test at the
                  // board height to verify that a leaf cannot intersect the sign itself.
                  const hits = new T.Raycaster(eye,p.clone().sub(eye).normalize(),0,eye.distanceTo(p)+.01)
                    .intersectObject(world.group,true);
                  if (hits[0]?.object !== face) throw new Error(world.floor.id+'F '+data.id+' 侧牌被遮挡 '+JSON.stringify({state,x,y,object:hits[0]?.object.parent.name}));
                  result[state ? 'leafClearanceRays' : 'eyeRays']++;
                }
              }
            }
            for (const x of [-.04,0,.04]) for (const y of [-.20,0,.20]) {
              const p = blade.localToWorld(new T.Vector3(x,y,.009));
              const backing = new T.Raycaster(p,wallNormal.clone().negate(),.014,.030)
                .intersectObject(world.group,true).find(hit => !hit.object.material.transparent);
              if (!backing) throw new Error(world.floor.id+'F '+data.id+' 支架未接实墙');
              result.backingRays++;
            }
            result.blades++;
          }
          if (covered.size !== RESTROOMS[world.floor.id].length) throw new Error('公共卫生间侧牌覆盖不足');
          result.publicRooms += covered.size;
        }
        // The existing header check needs every floor loaded at the same time.
        if (!h.stream) result.headers = checkRestroomSigns(h,T,RESTROOMS,restroomAtDoor).headers;
        if (result.blades !== 6 || result.publicRooms !== 12 || result.accessibleGroups !== 3) throw new Error('侧牌数量错误');
        return result;
      })()`);
      results.push({ mobile, streaming, ...result });
    }
    assert.deepEqual(browser.errors, []);
  } finally { await browser.close(); }
}
console.log(JSON.stringify(results));

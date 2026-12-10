import assert from 'node:assert/strict';
import { browserSession } from '../shared/browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const check = `(async () => {
  const h = window.__hospital;
  const T = await import('/node_modules/three/build/three.module.js');
  const { MAT } = await import('/src/render/materials/palette.js');
  const { signFace } = await import('/src/render/screens/sign-face.js');
  const { blocksOpening, openingClearances } = await import('/src/scene/spatial/opening-clearance.js');
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const titles = [
    ['急诊眼科', '急诊综合科', '急诊耳鼻喉科', '急诊创伤科', '胸痛卒中', '急诊妇科', '急诊口腔科', '超声科', '心电图室', 'CT', 'DR', '取药'],
    ['急诊儿科', '急诊检验'],
  ];
  const result = { signs: 0, screens: 0, screenRays: 0, doorStates: 0, readableFaces: 0 };
  for (const world of h.built.slice(0, 2)) {
    const { floor, group, doors, collision } = world;
    const view = floor.views[0];
    assert(await h.go(floor.id, view.x, view.z, view.lookX, view.lookZ) !== false, '楼层未加载');
    h.scene.updateMatrixWorld(true);
    const clearances = openingClearances(floor);
    const plates = [];
    group.traverse(object => { if (object.userData.departmentBlade || object.userData.pharmacyBlade) plates.push(object); });
    assert(plates.length === titles[floor.id - 1].length, floor.id + 'F 科室竖牌数量错误');
    for (const title of titles[floor.id - 1]) {
      const plate = plates.find(o => o.userData.sign.title === title);
      const screen = group.getObjectByName(title + ' · 竖屏叫号');
      assert(plate?.userData.sign.title === title, '缺少科室或取药三角牌：' + title);
      if (title !== '取药') {
        assert(screen, '缺少科室叫号屏：' + title);
        assert(plate.position.y - .26 - screen.position.y - screen.userData.queueDisplay.height / 2 >= .10,
          '三角牌与叫号屏上下净空不足：' + title);
        const position = plate.getWorldPosition(new T.Vector3()), below = screen.getWorldPosition(new T.Vector3());
        const normal = plate.getWorldDirection(new T.Vector3());
        const offset = position.clone().sub(below);
        assert(Math.abs(offset.x * normal.z - offset.z * normal.x) < .002
          && screen.getWorldDirection(new T.Vector3()).dot(normal) > .999, '三角牌未在屏幕正上方：' + title);
        const duplicates = [];
        group.traverse(o => { if (['room', 'wall-room', 'header-room'].includes(o.userData.sign?.kind)
          && [title, title + ' 检查室'].includes(o.userData.sign.title)) duplicates.push(o.name); });
        assert(!duplicates.length, '科室门口仍有重复名称牌：' + title + ' / ' + duplicates);
        for (const x of [-.25, 0, .25]) for (const y of [-.44, 0, .44]) {
          const target = screen.localToWorld(new T.Vector3(x, y, .030));
          const hit = new T.Raycaster(target.clone().addScaledVector(normal, .30), normal.clone().negate(), 0, .301)
            .intersectObject(group, true)[0];
          assert(hit?.object.parent === screen && Math.abs(hit.distance - .30) < .003, '叫号屏被既有设施遮挡：' + title);
          result.screenRays++;
        }
        result.screens++;
      }
      const point = (x, y, z) => plate.localToWorld(new T.Vector3(x, y, z));
      const ray = (from, direction, far) => new T.Raycaster(from, direction, 0, far).intersectObject(group, true)[0];
      const footprint = [[-.10, 0], [.10, 0], [0, .17]].map(([x, z]) => {
        const p = point(x, 0, z);
        return [p.x, p.z];
      });
      assert(!blocksOpening(footprint, clearances), '三角牌伸入门洞：' + title);
      const up = new T.Vector3(0, 1, 0);
      for (const [x, z, inside] of [[-.08, .012, true], [.08, .012, true], [0, .163, true],
        [-.06, .13, false], [.06, .13, false], [0, .177, false]]) {
        const hit = ray(point(x, -.30, z), up, .06);
        assert(inside ? hit?.object.material === MAT.wallDark && Math.abs(hit.distance - .04) < .002 : !hit,
          '牌底缺少规定大小的三角截面：' + title + ' / ' + [x, z]);
      }
      const intoWall = plate.getWorldDirection(new T.Vector3()).negate();
      for (const x of [-.08, .08]) for (const y of [-.20, .20]) {
        const backing = ray(point(x, y, .008), intoWall, .024);
        assert(backing && Math.abs(backing.distance - .008) < .005 && backing.object.material !== MAT.wallDark,
          '三角牌背面未贴实墙：' + title);
      }

      const print = signFace(title, '', { kind: 'vertical', theme: 'clinical', aspect: .37 });
      const readsFrom = (eye, side) => [.016, .050, .084].every(x => [-.212, 0, .212].every(y => {
        const target = point(side * x, y, .17 - x * 1.74);
        const direction = target.clone().sub(eye);
        const length = direction.length();
        const hit = ray(eye, direction.normalize(), length + .005);
        return hit?.object.material === print && hit.point.distanceTo(target) < .006;
      }));
      const visible = side => {
        for (const distance of [1.60, 1.10, 2.15, .70]) for (const offset of [1.20, .83, .56, 1.55]) {
          const eye = point(side * distance, 0, offset);
          eye.y = floor.y + 1.67;
          if (collision.clear(eye.x, eye.z) && readsFrom(eye, side)) return true;
        }
        return false;
      };
      const centre = point(0, 0, 0);
      const nearby = doors.filter(door => Math.hypot(door.x - centre.x, door.z - centre.z) < 2.8);
      const close = () => { for (const door of nearby) { door.hold = 0; door.update(1, null, 'manual'); } };
      close();
      for (const advance of [0, .20, .40]) {
        if (advance) for (const door of nearby) { door.activate(); door.update(advance, null, 'manual'); }
        h.scene.updateMatrixWorld(true);
        for (const side of [-1, 1]) {
          assert(visible(side), '走廊一侧读不到完整科室牌：' + title + ' / ' + [advance, side]);
          result.readableFaces++;
        }
        result.doorStates++;
      }
      close();
      result.signs++;
    }
  }
  return result;
})()`;

const results = [];
for (const mobile of process.env.SIDE_SIGN_QUICK ? [false] : [false, true]) {
  const browser = await browserSession({ mobile });
  try {
    for (const streaming of process.env.SIDE_SIGN_QUICK ? [false] : [false, true]) {
      await browser.navigate(streaming ? origin : new URL('?scene=full', origin).href);
      results.push({ mobile, streaming, ...await browser.evaluate(check) });
    }
    assert.deepEqual(browser.errors, []);
  } finally { await browser.close(); }
}
console.log(JSON.stringify(results));

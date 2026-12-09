import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { browserSession } from '../../shared/browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const results = [];
const checks = `(async () => {
  const h = window.__hospital, THREE = await import('/node_modules/three/build/three.module.js');
  const { LIFT_STOPS } = await import('/src/data/elevator-stops.js');
  const { MAT } = await import('/src/render/materials/palette.js');
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const result = { cabins: 0, panels: 0, floorButtons: 0, visibleFaces: 0, ceilingRays: 0, walkSteps: 0 };
  for (const car of h.lifts.cars) {
    const panels = [], buttons = [], indexes = [];
    car.cabin.traverse(object => {
      if (object.userData.elevatorControlPanel) panels.push(object);
      if (object.userData.elevatorFloorButton) buttons.push(object);
      if (object.userData.elevatorIndex) indexes.push(object);
      assert(object.material !== MAT.wood && object.material !== MAT.mirror, car.id + ' 还保留旧木饰面或镜面墙');
    });
    assert(panels.length === 2, car.id + ' 缺少两侧操纵面板');
    assert(indexes.length === 1, car.id + ' 缺少背墙楼层索引');
    assert(JSON.stringify(indexes[0].userData.elevatorIndex.stops) === JSON.stringify(LIFT_STOPS[car.id]), car.id + ' 索引停靠不符');
    assert(indexes[0].position.y - indexes[0].scale.y / 2 > .90, car.id + ' 扶手遮挡楼层索引');
    assert(buttons.length === car.stops.length * 2, car.id + ' 楼层按钮数量错误');
    await h.go(car.floor, car.x - car.nx * 1.05, car.z - car.nz * 1.05, car.x, car.z);
    h.scene.updateMatrixWorld(true);
    const eye = car.cabin.localToWorld(new THREE.Vector3(0, 1.67, -1.05));
    const visible = (object, point = object.getWorldPosition(new THREE.Vector3())) => {
      const ray = new THREE.Raycaster(eye, point.clone().sub(eye).normalize(), 0, eye.distanceTo(point) + .01);
      const hit = ray.intersectObject(h.scene, true).find(hit => hit.object.visible);
      assert(hit?.object === object || object.children.includes(hit?.object), car.id + ' ' + object.name + ' 被遮挡');
      result.visibleFaces++;
    };
    for (const panel of panels) {
      const floors = panel.children.filter(object => object.userData.elevatorFloorButton);
      assert(JSON.stringify(floors.map(object => object.userData.elevatorFloorButton.floor)) === JSON.stringify(car.stops), car.id + ' 两侧按钮停靠不符');
      const display = panel.getObjectByName('轿厢楼层显示');
      visible(display);
      for (const button of floors) {
        const { floor, enabled } = button.userData.elevatorFloorButton;
        assert(enabled === car.canRide(floor), car.id + ' 预留按钮亮灯错误');
        const point = button.localToWorld(new THREE.Vector3(0, 0, .014));
        visible(button, point); result.floorButtons++;
      }
      result.panels++;
    }
    for (const dx of [-.28, 0, .28]) for (const dy of [-.57, 0, .57])
      visible(indexes[0], indexes[0].localToWorld(new THREE.Vector3(dx, dy / indexes[0].scale.y, 0)));
    for (const x of [-car.cabinWidth * .28, car.cabinWidth * .28]) for (const at of [.30, .60]) {
      const from = car.cabin.localToWorld(new THREE.Vector3(x, 2.1, -car.depth * at));
      const ray = new THREE.Raycaster(from, new THREE.Vector3(0, 1, 0), 0, .5);
      const hits = ray.intersectObject(car.cabin, true);
      assert(hits[0]?.object.material.emissiveIntensity > 0, car.id + ' 筒灯被吊顶遮挡');
      result.ceilingRays++;
    }
    const floor = car.floor, world = floor ? h.built[floor - 1] : h.basement;
    await h.go(floor, car.x + car.nx * .65, car.z + car.nz * .65, car.x, car.z);
    assert(car.request(floor), car.id + ' 本层呼梯失败');
    for (let i = 0; i < 60; i++) car.update(.025, floor, h.player.position, () => {});
    assert(car.door > .99, car.id + ' 未开门');
    for (const to of [-.90, .65]) {
      const p = h.player.position, x = car.x + car.nx * to, z = car.z + car.nz * to;
      const distance = Math.hypot(p.x - x, p.z - z), steps = Math.ceil(distance / .025);
      h.player.yaw = Math.atan2(p.x - x, p.z - z);
      h.player.keys.add('KeyW'); h.player.keyDeadline = Infinity;
      for (let i = 0; i < steps; i++) {
        h.player.speed = 1.72;
        h.player.update(distance / steps / 1.72, h.staircases.navigation(world, p), false);
        result.walkSteps++;
      }
      h.player.resetInput();
      assert(Math.hypot(p.x - x, p.z - z) < .003, car.id + ' 轿厢出入口受阻');
    }
    assert(Array.from({ length: 13 }, (_, i) => i + 4).every(floor => !car.request(floor)), car.id + ' 预留层解锁');
    result.cabins++;
  }
  return result;
})()`;

for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  try {
    const modes = [];
    for (const full of [true, false]) {
      await browser.navigate(new URL(full ? '?scene=full' : '', origin).href);
      const result = await browser.evaluate(checks);
      modes.push({ full, ...result });
    }
    const screenshots = [];
    for (const [name, id, side, depth, targetSide, targetDepth, pitch] of [
      ['back', 'DT1', 0, .40, 0, null, -.10],
      ['control', 'DT3', -.35, .95, .90, .52, -.43],
      ['floor', 'JZ1', 0, .35, 0, null, -.63],
    ]) {
      await browser.evaluate(`(async () => {
        const h = window.__hospital, c = h.lifts.cars.find(c => c.id === '${id}');
        const THREE = await import('/node_modules/three/build/three.module.js');
        const at = c.cabin.localToWorld(new THREE.Vector3(${side}, 0, -${depth}));
        const look = c.cabin.localToWorld(new THREE.Vector3(${targetSide}, 0, -${targetDepth ?? 'c.depth'}));
        await h.go(c.floor, at.x, at.z, look.x, look.z, c.y, ${pitch});
        document.getElementById('interact').style.visibility = 'hidden';
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      })()`);
      screenshots.push(await browser.capture('elevator-cabin-' + (mobile ? 'mobile-' : 'desktop-') + name));
    }
    assert.deepEqual(browser.errors, []);
    results.push({ mobile, modes, screenshots, errors: browser.errors });
  } finally { await browser.close(); }
}
const directory = process.env.TEST_ARTIFACTS || path.join(process.env.TMPDIR || '/tmp', 'opencode');
const file = path.join(directory, 'elevator-cabins-validation.json');
fs.writeFileSync(file, JSON.stringify(results, null, 2));
console.log(JSON.stringify({ file, results }, null, 2));

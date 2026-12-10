import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { browserSession } from '../../shared/browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const results = [];
const checks = `(async () => {
  const h = window.__hospital, THREE = await import('/node_modules/three/build/three.module.js');
  const { MAT } = await import('/src/render/materials/palette.js');
  const { nearestAction } = await import('/src/interaction/actions/nearest-action.js');
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const peers = { JZ1: 'JZ2', JZ2: 'JZ1', DT1: 'DT2', DT2: 'DT1', DT3: 'DT4', DT4: 'DT3' };
  const result = { landings: 0, headRays: 0, signRays: 0, displayRays: 0, pairedCalls: 0, innerHeadRays: 0, walkSteps: 0, floors: [] };
  const headers = [];
  h.scene.traverse(object => { if (object.userData.liftHeader) headers.push(object); });
  assert(headers.filter(head => head.userData.liftHeader.floor <= 3).length === 25, 'Missing a B1–3F landing header');
  const activeFloors = h.stream ? [1, 2, 3, 0, 1] : [1, 2, 3, 0];
  for (const floor of activeFloors) {
    const world = floor ? h.built[floor - 1] : h.basement;
    const ceiling = world.floor.ceiling;
    const onFloor = headers.filter(o => o.userData.liftHeader.floor === floor);
    for (const head of onFloor) {
      const car = h.lifts.cars.find(c => c.id === head.userData.liftHeader.id);
      assert(head.material === MAT.steel, head.userData.liftHeader.id + ' ' + floor + 'F 金属门头材质未延伸至顶部');
      assert(head.userData.liftHeader.top >= ceiling,
        head.userData.liftHeader.id + ' ' + floor + 'F 门头未到天花板');
      const sideMetals = head.parent.children.filter(o => o.userData.liftSideMetal);
      assert(sideMetals.length === 2, head.userData.liftHeader.id + ' ' + floor + 'F 缺少两侧金属条');
      for (const sideMetal of sideMetals) {
        assert(sideMetal.material === MAT.steel, sideMetal.userData.liftSideMetal.id + ' ' + floor + 'F 侧金属条材质错误');
        assert(sideMetal.userData.liftSideMetal.top >= ceiling,
          sideMetal.userData.liftSideMetal.id + ' ' + floor + 'F 侧金属条未到天花板');
        if (sideMetal.userData.liftSideMetal.id === 'DT5') {
          const { width } = sideMetal.userData.liftSideMetal;
          assert(width <= .027 && Math.abs(Math.abs(sideMetal.position.x) + width / 2 - car.width / 2) < .001,
            floor + 'F DT5侧金属条须收在门洞边线内');
        }
      }
      if (head.userData.liftHeader.id === 'DT5') {
        assert(Math.abs(head.userData.liftHeader.width - car.width) < .001,
          floor + 'F DT5门头宽于门洞，将伸入相邻墙垛');
      }
      await h.go(floor, car.x + car.nx * .75, car.z + car.nz * .75, car.x, car.z);
      h.scene.updateMatrixWorld(true);
      const group = head.parent, normal = new THREE.Vector3(car.nx, 0, car.nz);
      if (head.userData.liftHeader.id === 'DT5' && floor > 0) {
        const { inPolygon } = await import('/src/scene/spatial/polygons.js');
        for (let column = 0; column <= 28; column++) for (const depth of [-.11, 0, .11]) {
          const point = group.localToWorld(new THREE.Vector3((column / 28 - .5) * car.width, 2.5, depth));
          assert(!world.floor.walls.some(wall => inPolygon(wall, point.x, point.z)),
            floor + 'F DT5金属门头与CAD墙体重叠：' + [point.x, point.z]);
        }
        assert(world.floor.walls.some(wall => inPolygon(wall, 13.4, 2.88)),
          floor + 'F DT5门洞左上侧CAD短墙垛缺失');
        const wallRay = new THREE.Raycaster(
          new THREE.Vector3(12.5, world.floor.y + 3.1, 2.88), new THREE.Vector3(1, 0, 0));
        const wallHit = wallRay.intersectObject(world.group, true)[0];
        assert(wallHit && Math.abs(wallHit.point.x - 13.288) < .01,
          floor + 'F DT5门洞左上侧短墙垛未延伸至顶部实体墙');
        // From the hall, look up at the strip between the CAD pier and the jamb.
        const eye = new THREE.Vector3(12.22, world.floor.y + 1.67, 3.3);
        for (const z of [2.989, 3.04, 3.091]) {
          for (const y of [2.51, 2.53, (2.52 + ceiling) / 2, ceiling - .001]) {
            const point = new THREE.Vector3(13.343, world.floor.y + y, z);
            const ray = new THREE.Raycaster(eye, point.clone().sub(eye).normalize(), 0, eye.distanceTo(point) + .01);
            const hit = ray.intersectObject(world.group, true)[0];
            assert(hit && Math.abs(hit.point.x - point.x) < .005,
              floor + 'F DT5左门框旁墙面未连续收口：' + [y, z]);
          }
        }
      }
      // Intersect the actual mesh from the hall at both level and upward
      // angles, including the last millimetre below the ceiling joint.
      for (let column = 0; column <= 12; column++) for (let row = 0; row <= 10; row++) {
        const headerSpan = head.userData.liftHeader.id === 'DT5' ? car.width - .01 : car.width + .35;
        const x = (column / 12 - .5) * headerSpan;
        const y = 2.43 + (ceiling - .001 - 2.43) * row / 10;
        const point = group.localToWorld(new THREE.Vector3(x, y, .115));
        for (const tilt of [0, .18]) {
          const eye = point.clone().addScaledVector(normal, .7); eye.y -= tilt;
          const ray = new THREE.Raycaster(eye, point.clone().sub(eye).normalize(), 0, .9);
          const hit = ray.intersectObject(head)[0];
          assert(hit && hit.distance < .8, car.id + ' ' + floor + 'F head has a hole');
          result.headRays++;
        }
      }
      const plaque = group.children.find(o => o.userData.sign);
      const face = plaque.children.find(o => o.geometry?.type === 'PlaneGeometry');
      for (const x of [-.4, -.2, 0, .2, .4]) for (const y of [-.06, 0, .06]) {
        const point = plaque.localToWorld(new THREE.Vector3(x * plaque.userData.sign.width, y, .021));
        const ray = new THREE.Raycaster(point.clone().addScaledVector(normal, .6), normal.clone().negate(), 0, .65);
        assert(ray.intersectObject(world.group, true)[0]?.object === face, car.id + ' plaque is covered');
        result.signRays++;
      }
      const display = group.children.find(o => o.geometry?.type === 'PlaneGeometry');
      for (const x of [-.14, 0, .14]) {
        const point = display.localToWorld(new THREE.Vector3(x, 0, 0));
        const ray = new THREE.Raycaster(point.clone().addScaledVector(normal, .6), normal.clone().negate(), 0, .65);
        assert(ray.intersectObject(world.group, true)[0]?.object === display, car.id + ' floor display is covered');
        result.displayRays++;
      }
      if (onFloor.some(o => o.userData.liftHeader.id === peers[car.id])) {
        const peer = h.lifts.cars.find(c => c.id === peers[car.id]);
        const [north, south] = car.z < peer.z ? [car, peer] : [peer, car];
        const middle = (north.z + south.z) / 2;
        const panel = group.getObjectByName('厅门呼叫按钮');
        assert(panel, car.id + ' 缺少呼叫面板');
        const bounds = new THREE.Box3().setFromObject(panel);
        assert(bounds.min.z > north.z + north.width / 2 && bounds.max.z < south.z - south.width / 2
          && (car === north ? bounds.max.z < middle : bounds.min.z > middle), car.id + ' 面板未各自安装在两门间');
        const point = panel.getWorldPosition(new THREE.Vector3());
        const backing = point.clone();
        backing.x = (car.nx > 0 ? bounds.min.x : bounds.max.x) + car.nx * .004;
        const wall = new THREE.Raycaster(backing, normal.clone().negate(), 0, .012)
          .intersectObject(h.scene, true).find(hit => hit.object.parent !== panel);
        assert(wall, car.id + ' 面板未贴实墙');
        const position = new THREE.Vector3(point.x + normal.x * .95, world.floor.y, middle);
        const eye = position.clone(); eye.y += 1.67;
        for (const button of panel.children.slice(1)) {
          const centre = button.getWorldPosition(new THREE.Vector3());
          const visible = new THREE.Raycaster(eye, centre.clone().sub(eye).normalize(), 0, eye.distanceTo(centre))
            .intersectObject(h.scene, true)[0]?.object;
          assert(visible === button, car.id + ' 呼叫按钮被挡');
        }
        const yaw = Math.atan2(position.x - point.x, position.z - point.z);
        assert(nearestAction(world, floor, { position, yaw }, h.lifts, 'manual')?.car === car, car.id + ' 面板呼叫到了另一部电梯');
        result.pairedCalls++;
      }
      // Use the existing car state machine and player movement to cross the
      // real landing threshold after calling it to this floor.
      assert(car.request(floor), car.id + ' call rejected');
      for (let tick = 0; tick < 1000 && (car.floor !== floor || car.door < .99); tick++)
        car.update(.025, floor, h.player.position, () => {});
      assert(car.floor === floor && car.door > .98, car.id + ' did not open');
      h.scene.updateMatrixWorld(true);
      // The open doorway must have one visible soffit at each depth, even
      // where the moving cabin ceiling overlaps the fixed landing head.
      for (const side of [-.42, -.21, 0, .21, .42]) for (const z of [-.105, -.06, -.02, .04]) {
        const point = group.localToWorld(new THREE.Vector3(side * car.width, 2.41, z));
        for (const retreat of [0, .45]) {
          const eye = point.clone().addScaledVector(normal, -retreat); eye.y -= .55;
          const ray = new THREE.Raycaster(eye, point.clone().sub(eye).normalize(), 0, 1.2);
          const hits = ray.intersectObject(h.scene, true).filter(hit => !hit.object.material.transparent);
          assert(hits.length && hits[0].point.y >= floor * 4.5 - 4.5 + 2.409, car.id + ' inner head has a gap');
          const nearest = hits[0];
          assert(!hits.some(hit => hit.object !== nearest.object && Math.abs(hit.distance - nearest.distance) < .002),
            car.id + ' cabin ceiling and landing header share a visible plane');
          result.innerHeadRays++;
        }
      }
      for (const destination of [-.75, .75]) {
        const p = h.player.position;
        const x = car.x + car.nx * destination, z = car.z + car.nz * destination;
        const distance = Math.hypot(x - p.x, z - p.z), count = Math.ceil(distance / .025);
        h.player.yaw = Math.atan2(p.x - x, p.z - z);
        h.player.keys.add('KeyW'); h.player.keyDeadline = Infinity;
        for (let step = 0; step < count; step++) {
          h.player.speed = 1.72;
          h.player.update(distance / count / 1.72, h.staircases.navigation(world, p), false);
          result.walkSteps++;
        }
        h.player.resetInput();
        assert(Math.hypot(p.x - x, p.z - z) < .003, car.id + ' ' + floor + 'F landing threshold blocked');
      }
      assert(Array.from({ length: 12 }, (_, i) => i + 4).every(id => car.canRide(id))
        && car.canRide(16) === !car.id.startsWith('JZ'), 'Upper transport stops are incorrect');
      result.landings++;
    }
    result.floors.push({ floor, landings: onFloor.length });
  }
  assert(result.pairedCalls === (h.stream ? 26 : 20), '成对电梯呼叫面板覆盖不足');
  for (const car of h.lifts.cars) {
    car.request(1);
    for (let tick = 0; tick < 1000 && (car.floor !== 1 || car.door < .99); tick++)
      car.update(.025, 1, { x: 0, z: 0 }, () => {});
  }
  await h.go(1, 40.2, 11.65, 38.11, 11.65, 0, .32);
  return result;
})()`;

for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  try {
    await browser.navigate(new URL('?scene=full', origin).href);
    const full = await browser.evaluate(checks);
    await browser.navigate(origin);
    const streamed = await browser.evaluate(checks);
    const screenshots = [];
    for (const [name, pose] of [
      ['inpatient', [1, 40.2, 11.65, 38.11, 11.65, 0, .32]],
      ['emergency', [1, 7.8, 10.8, 10.11, 10.8, 0, .28]],
      ['service', [1, 12.22, 3.3, 13.469, 3.1, 0, .67]],
      ['second-floor', [2, 40.2, 11.65, 38.11, 11.65, 4.5, .32]],
    ]) {
      await browser.evaluate('window.__hospital.go(...' + JSON.stringify(pose) + ')');
      await browser.evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))');
      screenshots.push(await browser.capture('lift-head-' + (mobile ? 'mobile-' : 'desktop-') + name));
    }
    assert.deepEqual(browser.errors, []);
    results.push({ mobile, full, streamed, screenshots, errors: browser.errors });
  } finally { await browser.close(); }
}

const file = path.join(process.env.TEST_ARTIFACTS || path.join(os.tmpdir(), 'opencode'), 'lift-headers-validation.json');
fs.writeFileSync(file, JSON.stringify(results, null, 2));
console.log(JSON.stringify({ file, results }, null, 2));

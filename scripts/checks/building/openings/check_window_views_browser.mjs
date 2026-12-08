import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { browserSession } from '../../shared/browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const results = [];
let output;
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  output = browser.output;
  try {
    await browser.navigate(new URL('?scene=full', origin).href);
    const full = await browser.evaluate(`(async () => {
      const h = window.__hospital, T = await import('/node_modules/three/build/three.module.js');
      const { inPolygon } = await import('/scripts/checks/shared/scene-geometry.mjs');
      const { currentRoom } = await import('/src/interaction/navigation/room-location.js');
      const { checkOffices } = await import('/scripts/checks/spaces/staff/check_offices.mjs');
      const { checkDutyLayouts } = await import('/scripts/checks/spaces/staff/check_duty_layouts.mjs');
      const { checkChangingRooms } = await import('/scripts/checks/spaces/staff/check_changing_rooms.mjs');
      const { checkCriticalCare } = await import('/scripts/checks/spaces/critical-care/check_critical_care.mjs');
      const officeLayouts = await fetch('/src/spaces/staff/offices/layouts.json').then(r => r.json());
      const dutyLayouts = await fetch('/src/spaces/staff/duty-layouts.json').then(r => r.json());
      return { offices: checkOffices(h, T, officeLayouts, inPolygon, currentRoom),
        duty: checkDutyLayouts(h, T, dutyLayouts, inPolygon),
        changing: checkChangingRooms(h, T, inPolygon), critical: checkCriticalCare(h, T, inPolygon) };
    })()`);
    await browser.navigate(origin);
    const streamed = await browser.evaluate(`(async () => {
      const h = window.__hospital, T = await import('/node_modules/three/build/three.module.js');
      const { patientHeadWall } = await import('/src/scene/spatial/wall-mount.js');
      const { CHANGING_BATHROOMS } = await import('/src/spaces/staff/changing/bathrooms.js');
      const { updateNursingClocks } = await import('/src/render/screens/nursing-summary.js');
      const assert = (ok, message) => { if (!ok) throw new Error(message); };
      const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
      const settle = async () => {
        for (let i = 0; i < 600; i++) {
          if (!document.getElementById('scene').hasAttribute('aria-busy')) return;
          await frame();
        }
        throw new Error('Stream did not settle');
      };
      const result = { terraceRoutes: 0, walkingSamples: 0, bathroomFixtures: 0, roofRays: 0, resusBeds: 0 };
      for (const mode of ['manual', 'auto']) {
        assert(await h.go(3, 15.1005, 38.7, 15.1005, 42, 9, 0), 'EICU destination failed');
        const w = h.built[2], p = h.player.position;
        const door = w.doors.find(d => Math.hypot(d.x - 15.1005, d.z - 39.601) < .02);
        assert(door, 'Missing EICU terrace door');
        door.hold = 0; door.update(1, null, 'manual');
        assert(!w.collision.clear(door.x, door.z), 'Closed terrace door lost collision');
        if (mode === 'manual') door.activate();
        door.update(.5, p, mode);
        for (const target of [41, 38.7]) {
          const distance = Math.abs(target - p.z), count = Math.ceil(distance / .025);
          h.player.yaw = Math.atan2(0, p.z - target);
          h.player.keys.add('KeyW'); h.player.keyDeadline = Infinity;
          for (let i = 0; i < count; i++) {
            const dt = distance / count / 1.72;
            if (mode === 'manual' && Math.hypot(p.x - door.x, p.z - door.z) < door.range) door.activate();
            door.update(dt, p, mode); h.player.speed = 1.72;
            h.player.update(dt, h.staircases.navigation(w, p), false);
            assert(Math.abs(p.y - 9) < .001, 'Terrace threshold changed walking elevation');
            result.walkingSamples++;
          }
          assert(Math.hypot(p.x - 15.1005, p.z - target) < .001, 'Terrace walk blocked: ' + mode);
        }
        h.player.resetInput(); result.terraceRoutes++;
      }
      h.scene.updateMatrixWorld(true);
      result.eicuSouthWindowRays = 0;
      for (const x of [14, 16, 18, 20]) {
        const hits = new T.Raycaster(new T.Vector3(x, 10.7, 39.45), new T.Vector3(0, 0, 1), 0, .3)
          .intersectObject(h.built[2].group, true);
        assert(hits.some(hit => hit.object.material.transparent), 'EICU south window missing');
        assert(!hits.some(hit => !hit.object.material.transparent), 'Opaque wall behind EICU south window');
        result.eicuSouthWindowRays++;
      }
      await h.go(2, 51.6, 21, 49.5, 24.13, 4.5, -.15);
      for (const room of CHANGING_BATHROOMS) {
        const fixtures = [];
        h.built[1].group.traverse(o => {
          const tag = o.userData.changingBathroom;
          if (tag?.id === room.id && ['蹲式厕位', '淋浴房'].includes(tag.role)) fixtures.push(o);
        });
        assert(fixtures.length === room.toilets.length + room.showers.length, 'Changing bathroom fixtures missing: ' + room.id);
        assert(fixtures.filter(o => o.userData.changingBathroom.role === '淋浴房').length === 2, 'Each changing suite needs two showers');
        result.bathroomFixtures += fixtures.length;
      }
      await h.go(3, 25.8, 30.5, 35, 26, 9, -.3);
      await settle(); h.scene.updateMatrixWorld(true);
      const visible = []; h.scene.traverseVisible(o => { if (o.isMesh) visible.push(o); });
      for (const x of [35.2, 39, 43, 48.4]) for (const z of [23.5, 26.5, 29.5]) {
        const hits = new T.Raycaster(new T.Vector3(x, 9.2, z), new T.Vector3(0, -1, 0), 0, 1)
          .intersectObjects(visible, false).filter(hit => !hit.object.material.transparent);
        assert(hits.some(hit => Math.abs(hit.point.y - 9) < .002), 'Lobby roof missing from distant shell: ' + [x, z]);
        result.roofRays++;
      }
      // Looking across the courtyard must discover furnishings outside the
      // normal 18 m / 14 m neighbourhood without first entering that room.
      const w = h.built[2], p = h.player.position;
      const far = w.tasks.filter(t => t.group && h.stream.taskReady(t)
        && h.stream.visibility.taskVisible(t, h.stream.view.get(3))
        && Math.hypot(Math.max(t.bounds[0] - p.x, 0, p.x - t.bounds[2]),
          Math.max(t.bounds[1] - p.z, 0, p.z - t.bounds[3])) > h.stream.radius);
      assert(far.length > 0, 'Visible courtyard rooms were not discovered');
      result.visibleRemoteTasks = far.map(t => t.name);
      const target = new T.WebGLRenderTarget(240, 180), previous = h.renderer.getRenderTarget();
      const pixels = [new Uint8Array(240 * 180 * 4), new Uint8Array(240 * 180 * 4)];
      const extra = w.tasks.filter(t => !t.group), hidden = w.tasks.filter(t => t.group && !t.group.visible);
      try {
        const draw = index => {
          h.renderer.setRenderTarget(target); h.renderer.render(h.scene, h.camera);
          h.renderer.readRenderTargetPixels(target, 0, 0, 240, 180, pixels[index]);
        };
        draw(0);
        for (const task of extra) h.stream.load(task);
        for (const task of hidden) task.group.visible = true;
        draw(1);
        let changed = 0;
        for (let i = 0; i < pixels[0].length; i += 4)
          if ([0, 1, 2].some(c => Math.abs(pixels[0][i + c] - pixels[1][i + c]) > 8)) changed++;
        assert(changed <= 24, 'Window view differs from complete furnishings: ' + changed + ' pixels');
        result.windowPixelDifference = changed;
      } finally {
        for (const task of extra) h.stream.unload(task);
        for (const task of hidden) task.group.visible = false;
        h.renderer.setRenderTarget(previous); target.dispose();
      }
      h.player.yaw += Math.PI; h.player.syncCamera();
      h.stream.select(3, p, { camera: h.camera });
      assert(far.every(t => !t.group || !h.stream.taskReady(t)), 'Looking away kept remote furniture rendered');
      for (const task of far) task.lastViewNeeded = performance.now() - 2000;
      h.stream.select(3, p, { camera: h.camera });
      assert(far.every(t => !t.group), 'Remote resources were not released after grace period');
      result.releasedRemoteTasks = far.length;
      h.player.yaw -= Math.PI; h.player.syncCamera();
      await h.stream.prepare(3, p, { camera: h.camera });
      assert(far.every(t => h.stream.taskReady(t)), 'Visible remote furniture did not reload');
      for (const [x, z, lookX, lookZ] of [[32.6, 3.8, 33.6, 2.35], [13.2, 16.3, 14.7, 17.3]]) {
        await h.go(3, x, z, lookX, lookZ);
        w.group.traverse(o => {
          const bed = o.userData.patientBed;
          if (!bed || bed.resusNumber === null) return;
          const gap = patientHeadWall(w.floor, o.position.x, o.position.z, o.rotation.y).distance - bed.headDepth;
          assert(Math.abs(gap) < .003, 'Resuscitation bed is detached from head wall');
          result.resusBeds++;
        });
      }
      await h.go(3, 29.5, 10.5, 27.69, 11, 9, -.05);
      const clocks = [];
      h.scene.traverseVisible(o => {
        for (const m of Array.isArray(o.material) ? o.material : [o.material])
          if (m?.userData.nursingClock && !clocks.includes(m.userData.nursingClock)) clocks.push(m.userData.nursingClock);
      });
      assert(clocks.length > 0, 'Nursing information screen missing');
      updateNursingClocks(new Date(2026, 11, 7, 23, 59, 59));
      const versions = clocks.map(c => c.map.version);
      assert(clocks.every(c => c.currentTime === '23:59:59'), 'Nursing screen time not synchronized');
      updateNursingClocks(new Date(2026, 11, 8, 0, 0, 0));
      assert(clocks.every((c, i) => c.currentTime === '00:00:00' && c.map.version > versions[i]), 'Clock failed across midnight');
      updateNursingClocks(); result.clockScreens = clocks.length;
      result.resources = h.stream.stats();
      h.player.resetInput(); return result;
    })()`);
    const screenshot = await browser.capture(mobile ? 'window-views-touch' : 'window-views-desktop');
    assert.deepEqual(browser.errors, []);
    results.push({ mobile, full, streamed, screenshot });
  } finally { await browser.close(); }
}
const file = path.join(output, 'window-views-validation.json');
fs.writeFileSync(file, JSON.stringify(results, null, 2) + '\n');
console.log(JSON.stringify({ file, results }, null, 2));

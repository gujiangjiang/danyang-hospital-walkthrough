import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { browserSession } from '../shared/browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const check = `(async () => {
  const h = window.__hospital, T = await import('/node_modules/three/build/three.module.js');
  const { ROOM_PLAQUE_EXCEPTIONS } = await import('/src/spaces/wayfinding/room-plaque-layouts.js');
  const { checkRestroomSigns } = await import('/scripts/checks/wayfinding/check_restroom_signs.mjs');
  const { RESTROOMS, restroomAtDoor } = await import('/src/spaces/restrooms/public-layouts.js');
  const { WARD_ROOMS } = await import('/src/spaces/ward/layout.js');
  const { inPolygon } = await import('/src/scene/spatial/polygons.js');
  const result = { plaques: 0, headers: 0, wardHeaders: 0, serviceWindows: 0, compact: 0, supported: 0,
    readable: 0, solidLayers: 0, doorStates: 0, requests: [], triangles: [], exceptions: [], omissions: [], issues: [] };
  for (const world of h.built.slice(0, 3)) {
    const { floor } = world, view = floor.views[0];
    await h.go(floor.id, view.x, view.z, view.lookX, view.lookZ);
    if (h.stream) await h.stream.prepare(floor.id, { x: view.x, z: view.z }, { overview: true });
    const { group, doors, collision } = world;
    for (const d of doors) { d.hold = 0; d.update(2, null, 'manual'); }
    h.scene.updateMatrixWorld(true);
    const meshes = [], plaques = [];
    group.traverse(o => {
      if (o.userData.roomWallPlaque || o.userData.roomHeaderPlaque) plaques.push(o);
      if (o.userData.departmentBlade) result.triangles.push({ floor: floor.id, title: o.userData.departmentBlade });
      if (o.userData.roomPlaqueAudit) {
        result.requests.push(...o.userData.roomPlaqueAudit.map(a => ({ floor: floor.id, ...a })));
        result.exceptions.push(...o.userData.roomPlaqueAudit.filter(a => a.status === 'header' && !/^3[0-9]{2}房$/.test(a.title) || a.existingGuide).map(a => ({ floor: floor.id, ...a })));
      }
      if (o.userData.roomPlaqueOmissions) result.omissions.push(...o.userData.roomPlaqueOmissions.map(a => ({ floor: floor.id, ...a })));
      if (o.isMesh) meshes.push(o);
    });
    const bounds = new Map(meshes.map(o => [o, new T.Box3().setFromObject(o)]));
    const moving = (world.detailRoot ?? group).children[1];
    for (const plate of plaques) {
      const info = plate.userData.sign, shape = plate.userData.roomWallPlaque || plate.userData.roomHeaderPlaque;
      const horizontal = !!plate.userData.roomHeaderPlaque, scale = shape.scale || 1;
      const point = (x, y, z) => plate.localToWorld(new T.Vector3(x, y, z));
      const normal = plate.getWorldDirection(new T.Vector3()), center = point(0, 0, 0);
      const box = new T.Box3().setFromCenterAndSize(center, new T.Vector3(3.2, .8, 3.2));
      const near = meshes.filter(o => bounds.get(o).intersectsBox(box));
      const ray = (from, to, items = near) => {
        const direction = to.clone().sub(from), distance = direction.length();
        return new T.Raycaster(from, direction.normalize(), 0, distance + .0002).intersectObjects(items, false)[0];
      };
      const label = floor.id + 'F / ' + info.title + ' / ' + (shape.at || [plate.userData.serviceWindowPlaque]).join(',');
      const issue = (kind, detail) => result.issues.push({ label, kind, detail });
      for (const [layer, x, bottom, z] of [['back', 0, -info.height / 2, .006], ['front', -info.width * .34, -info.height * (horizontal ? .36 : .4125), .018]]) {
        const hit = ray(point(x, bottom - .012, z), point(x, bottom + .003, z));
        if (hit?.object.material.userData.roomPlaqueLayer !== layer) issue('solid-layer', layer);
        else result.solidLayers++;
      }
      // Sample the rounded blue backing and the printed ivory polygon, away
      // from the deliberately exposed diagonal corner.
      const samples = [-.34, 0, .34].flatMap(x => [-.27, 0, .27].map(y => [x * info.width, y * info.height]));
      let supported = true;
      const supports = shape.mount === 'fixed-transom' ? [-.34, .34].map(x => [x * info.width, shape.frameHeight + .0185 - plate.position.y]) : samples;
      for (const [x, y] of supports) {
        const hit = ray(point(x, y, .04), point(x, y, -.025), near.filter(o => !o.material.userData.roomPlaquePart));
        if (!hit || Math.abs(hit.distance - .04) > (horizontal ? .014 : .009)) { supported = false; issue('support', [x, y, hit?.distance, hit?.object.name]); break; }
      }
      if (supported) result.supported++;
      let readable = true;
      for (const [x, y] of samples.filter(([x, y]) => !(x > 0 && y < -.01))) {
        const target = point(x, y, .0218), hit = ray(target.clone().addScaledVector(normal, .12), target);
        if (hit?.object.name !== '门牌印刷') { readable = false; issue('front', [x, y, hit?.object.name, hit?.distance]); break; }
      }
      let approach = false;
      for (const distance of [1.2, .9, .65]) for (const side of [0, -.35, .35]) {
        const eye = point(side, 1.67 - plate.position.y, distance);
        if (!collision.clear(eye.x, eye.z, .16)) continue;
        if (samples.filter(([x, y]) => !(x > 0 && y < -.01)).every(([x, y]) => {
          const target = point(x, y, .0218); return ray(eye, target)?.object.name === '门牌印刷';
        })) { approach = true; break; }
      }
      if (!approach) issue('approach', plate.position.toArray());
      if (readable && approach) result.readable++;
      const nearby = doors.filter(d => Math.hypot(d.x - center.x, d.z - center.z) < 2.8);
      for (const advance of [0, .20, .60]) {
        if (advance) for (const d of nearby) { d.activate(); d.update(advance, null, 'manual'); }
        h.scene.updateMatrixWorld(true);
        let collisionHit;
        for (const [x, y] of samples) {
          const hit = new T.Raycaster(point(x, y, .022), normal.clone().negate(), 0, .022).intersectObject(moving, true)[0];
          if (hit) { collisionHit = [advance, hit.object.name, hit.distance]; break; }
        }
        if (collisionHit) issue('door-contact', collisionHit);
        result.doorStates++;
      }
      for (const d of nearby) { d.hold = 0; d.update(2, null, 'manual'); }
      if (horizontal) result.headers++; else result.plaques++;
      if (scale < 1) result.compact++;
    }
    for (const request of result.requests.filter(a => a.floor === floor.id)) {
      if (request.existingGuide) {
        let guide = false;
        group.traverse(o => { if (o.userData.areaGate?.id === request.existingGuide) guide = true; });
        if (!guide) result.issues.push({ request, kind: 'missing-area-guide' });
        continue;
      }
      const installed = [];
      group.traverse(o => {
        const info = o.userData.roomWallPlaque || o.userData.roomHeaderPlaque;
        if (info?.at && info.at.every((value, i) => Math.abs(value - request.at[i]) < .001)
          && o.userData.sign?.title === request.title && info.outward === request.outward) installed.push(o);
      });
      if (installed.length !== 1) result.issues.push({ request, kind: 'missing-or-duplicate', count: installed.length });
      if (request.status === 'header' && !/^3[0-9]{2}房$/.test(request.title) && !ROOM_PLAQUE_EXCEPTIONS[floor.id]?.some(spec => spec.at.every((v, i) => Math.abs(v - request.at[i]) < .015)))
        result.issues.push({ request, kind: 'unreviewed-exception' });
    }
    const sanitary = floor.districts.filter(r => r.poly && (r.kind === 'wc' || r.wardBathroom || r.wardBathroomAnte || r.restroomAnte || r.kind === 'wash' && /卫生|淋浴|盥洗/.test(r.name)));
    for (const plate of plaques) {
      const p = plate.localToWorld(new T.Vector3(0, 0, .08));
      if (sanitary.some(r => inPolygon(r.poly, p.x, p.z))) result.issues.push({ floor: floor.id, kind: 'inside-bathroom', title: plate.userData.sign.title, at: [p.x, p.z] });
      if (plate.userData.wardRoomSign) {
        result.wardHeaders++;
        if (!plate.userData.roomHeaderPlaque) result.issues.push({ kind: 'ward-portrait', title: plate.userData.sign.title });
      }
      if (plate.userData.serviceWindowPlaque) result.serviceWindows++;
    }
    for (const omission of result.omissions.filter(a => a.floor === floor.id)) {
      if (plaques.some(plate => {
        const at = (plate.userData.roomWallPlaque || plate.userData.roomHeaderPlaque).at;
        return at?.every((v, i) => Math.abs(v - omission.at[i]) < .015);
      })) result.issues.push({ kind: 'internal-door-sign', omission });
    }
    if (floor.id === 3 && plaques.filter(o => o.userData.wardRoomSign).length !== WARD_ROOMS.length) result.issues.push({ kind: 'missing-ward-header' });
    if (!h.stream) continue;
    // Signs belong to the structural shell and must survive a later visit.
    const count = plaques.length;
    h.stream.releaseShell(world);
    await h.go(floor.id, view.x, view.z, view.lookX, view.lookZ);
    let rebuilt = 0; world.group.traverse(o => { if (o.userData.roomWallPlaque || o.userData.roomHeaderPlaque) rebuilt++; });
    if (rebuilt !== count) result.issues.push({ floor: floor.id, kind: 'rebuild', expected: count, actual: rebuilt });
  }
  if (!h.stream) result.restrooms = checkRestroomSigns(h, T, RESTROOMS, restroomAtDoor);
  return result;
})()`;

const results = [];
for (const mobile of process.env.PLAQUE_QUICK ? [false] : [false, true]) {
  const browser = await browserSession({ mobile });
  try {
    for (const streaming of process.env.PLAQUE_QUICK ? [false] : [false, true]) {
      await browser.navigate(streaming ? origin : new URL('?scene=full', origin).href);
      const result = await browser.evaluate(check);
      results.push({ mobile, streaming, ...result });
    }
    assert.deepEqual(browser.errors, []);
  } finally { await browser.close(); }
}
const output = process.env.TEST_ARTIFACTS || path.join(os.tmpdir(), 'opencode');
fs.writeFileSync(path.join(output, 'room-wall-plaques.json'), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results.map(({ requests, exceptions, triangles, omissions, ...result }) =>
  ({ ...result, requests: requests.length, exceptions: exceptions.length, triangles: triangles.length, omissions: omissions.length }))));
if (!process.env.PLAQUE_DIAGNOSTIC) for (const result of results) {
  assert.deepEqual(result.issues, [], '双层门牌存在承托、视线或门扇净空问题');
  assert.equal(result.triangles.length, 13, '诊室及医技三角牌覆盖变化');
  assert.equal(result.requests.length, 155, '房间门牌清单覆盖变化');
  assert.equal(result.plaques, 127, '双层墙牌数量变化');
  assert.equal(result.headers, 29, '双层窄横牌数量变化');
  assert.equal(result.wardHeaders, 18, '病房窄横牌数量变化');
  assert.equal(result.serviceWindows, 2, '收费或取药窗口新横牌缺失');
  assert.equal(result.exceptions.length, 10, '窄墙改横牌及院区导视清单变化');
}

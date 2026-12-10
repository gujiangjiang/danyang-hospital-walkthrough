import assert from 'node:assert/strict';
import { browserSession } from '../../shared/browser-session.mjs';
import { installReviewMapProbe } from '../../shared/review-viewpoints.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const offline = process.argv.includes('--offline');

function checkConnections(h, THREE, materials, id) {
  const world = h.built[id - 1];
  const meshes = [];
  h.scene.updateMatrixWorld(true);
  (world.detailRoot ?? world.group).traverseVisible(o => {
    if (o.isMesh && materials.includes(o.material)) meshes.push(o);
  });
  const cast = (x, y, z, dx, dz, length) => new THREE.Raycaster(new THREE.Vector3(x, world.floor.y + y, z),
    new THREE.Vector3(dx, 0, dz), 0, length).intersectObjects(meshes, false)[0];
  const d = Math.SQRT1_2, heights = [.055, .35, 1.48, 2.63, 2.87];
  const faces = {
    1: [
      ['医务人员休息室北门垛', [29.5105, 9.034], [29.5105, 9.222], [-1, 0]],
      ['摆药室西北窗墙', [-.3598, 3.190], [-.3598, 3.395], [-1, 0]],
    ],
    2: [
      ['二楼门厅西侧红框齐平墙柱', [34.708, 24.64], [34.708, 25.39], [-1, 0], .0014],
      ['东侧急诊值班 M1023 西门垛', [53.25, 14.008], [53.965, 13.294], [-d, -d], .0014],
      ['检验科值班门垛通面', [62.962, 11.0109], [63.134, 11.0109], [0, -1]],
      ['检验区北侧门垛', [61.759, 5.6091], [61.879, 5.6091], [0, -1]],
      ['男更衣室和急诊值班室斜墙接柱', [53.217, 14.042], [53.413, 13.846], [-d, -d]],
      ['病员准备和谈话间短门垛', [3.992, 33.132], [3.992, 33.274], [1, 0]],
      ['注射间侧墙折回', [11.1336, 16.735], [11.1336, 16.866], [1, 0]],
    ],
    3: [
      ['东侧通道斜墙接合', [53.26, 14.067], [55.16, 12.167], [-d, -d], .0014],
      ['东南斜窗之间的实体段', [56.313, 19.454], [56.622, 19.145], [d, d]],
      ['被服区柱面', [27.7198, 35.517], [27.7198, 35.699], [1, 0]],
      ['天井北侧墙角', [10.745, 16.6793], [10.802, 16.6793], [0, -1]],
    ],
  }[id];
  let rays = 0;
  for (const [label, a, b, [nx, nz], tolerance = .005] of faces) {
    for (const t of [.05, .19, .37, .59, .77, .94]) for (const y of heights) {
      const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
      const hit = cast(x + nx * .036, y, z + nz * .036, -nx, -nz, .07);
      if (!hit || Math.abs(hit.distance - .036) > tolerance)
        throw new Error(`${id}F ${label}：${[x, y, z]} → ${hit?.point.toArray()}`);
      rays++;
    }
  }
  for (const y of heights) {
    const hit = cast(16.3915, y, 22.208, 0, 1, .066);
    if (!hit || Math.abs(hit.point.z - 22.263) > .003) throw new Error(`${id}F FC甲5接柱透缝：${y}`);
    rays++;
    for (const x of [16.280, 16.292, 16.304, 16.316, 16.328]) for (const side of [-1, 1]) {
      const shift = side * d * .014;
      const hit = cast(x + shift, y, 38.396 - x + shift, -side * d, -side * d, .028);
      if (hit) throw new Error(`${id}F FC甲5窗附框仍带假墙：${hit.point.toArray()}`);
      rays++;
    }
  }
  return rays;
}

const closeUps = [
  ['resuscitation-jamb', [1, 16.17, 21.24, 16.391, 22.26, 0, -.32]],
  ['lab-door-jamb', [2, 62.6522, 10.6962, 63.055, 11, 4.5, -.28]],
  ['changing-room-joint', [2, 52.98, 13.38, 53.38, 13.88, 4.5, .16]],
  ['atrium-skirting', [2, 33.55, 25.62, 34.71, 25.07, 4.5, -.58]],
  ['east-duty-jamb', [2, 53.23, 12.39, 54.03, 13.33, 4.5, -.48]],
  ['south-east-wall', [3, 56.97, 16.67, 56.45, 19.20, 9, -.13]],
];

for (const mobile of [false, true]) {
  const b = await browserSession({ mobile });
  try {
    const mode = mobile ? '手机' : '桌面';
    if (offline) {
      await b.navigate(new URL('../../../../dist/index.html', import.meta.url).href);
      await b.evaluate(`(${installReviewMapProbe.toString()})([-3.1,-2.75,70.4,49.9]);document.getElementById('enter').click()`);
      for (const [floor, name, x, z] of [[1, '抢救室', 19.73, 26.28], [2, '男更衣室', 54, 16.60]]) {
        await b.evaluate(`(async()=>{
          if(window.__hospital) throw Error('离线版包含开发接口');
          document.getElementById('openGuide').click();document.querySelectorAll('#guideTabs button')[${floor - 1}].click();
          document.getElementById('cadMode').click();
          if(document.getElementById('cadMode').getAttribute('aria-pressed')!=='true')throw Error('无法切换CAD对照');
          document.getElementById('cadMode').click();
          const item=[...document.querySelectorAll('#viewList button')].find(b=>b.querySelector('strong')?.textContent===${JSON.stringify(name)});
          item.closest('details').open=true;item.click();
          const end=performance.now()+30000;
          while(document.getElementById('guide').open||document.getElementById('scene').hasAttribute('aria-busy')||
            Math.hypot((window.__auditMapPose?.x??0)-${x},(window.__auditMapPose?.z??0)-${z})>.025){
            if(performance.now()>end)throw Error('离线地图跳转超时');
            await new Promise(requestAnimationFrame);
          }
        })()`);
      }
      console.log(`${mode}离线：抢救室、男更衣室及CAD地图对照通过`);
    } else {
      const probe = `async id=>{
        const T=await import('/node_modules/three/build/three.module.js');
        const {MAT}=await import('/src/render/materials/palette.js');
        const {finish}=await import('/src/render/materials/finishes.js');
        return (${checkConnections.toString()})(window.__hospital,T,[MAT.wall,MAT.corian,finish.skirting,finish.panel,
          finish.cladding,finish.columnGuard,finish.facadeStone],id);
      }`;
      await b.navigate(new URL('?scene=full', origin).href);
      const full = [];
      for (const id of [1, 2, 3]) full.push(await b.evaluate(`(${probe})(${id})`));
      await b.navigate(origin);
      for (const [name, pose] of closeUps) {
        assert.ok(await b.evaluate(`window.__hospital.go(...${JSON.stringify(pose)})`));
        assert.equal(await b.evaluate(`(${probe})(${pose[0]})`), full[pose[0] - 1]);
        await b.capture(`wall-${mobile ? 'mobile' : 'desktop'}-${name}`);
      }
      console.log(`${mode}：${full.join('/')} 条逐层墙面与窗边射线，完整及按需场景通过`);
    }
    assert.deepEqual(b.errors, []);
  } finally { await b.close(); }
}

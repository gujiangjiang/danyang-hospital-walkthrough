import assert from 'node:assert/strict';
import { browserSession } from '../../shared/browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const cases = {
  tower: {
    model: '住院楼 · 楼顶院名', title: '丹阳市人民医院',
    pose: [1, 34.8, 51.7, 34.8, 24.72, -.35, 1.185],
  },
  inpatient: {
    model: '门外雨棚 · 内科大楼', title: '内科大楼',
    pose: [1, 42.001, 41.25, 42.001, 35.561, -.048, .67],
    canopy: { axis: 42.001, ceiling: 6.70, minHeight: 5.55 },
  },
  emergency: {
    model: '门外雨棚 · 急诊部', title: '急诊部',
    pose: [1, 17.157, 46.55, 17.157, 44.72, -.021, .68],
    canopy: { axis: 17.157, ceiling: 3.4715, minHeight: 2.80 },
  },
};
const selection = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(cases);
for (const key of selection) assert(Object.hasOwn(cases, key), '未知的外部标识：' + key);

const check = `(async ({ model, title, pose, canopy }) => {
  const h = window.__hospital, T = await import('/node_modules/three/build/three.module.js');
  const assert = (ok, message) => { if (!ok) throw Error(title + '：' + message); };
  assert(await h.go(...pose) !== false, '外部观察点无法到达');
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  h.scene.updateMatrixWorld(true);
  const sign = h.scene.getObjectByName(model), letters = sign?.getObjectByName(title);
  assert(letters?.material.alphaTest && letters.material.map, '缺少实体场景文字');
  const canvas = letters.material.map.image;
  const { width, height } = canvas;
  const data = canvas.getContext('2d').getImageData(0, 0, width, height).data;
  const ink = (x, y) => data[(y * width + x) * 4 + 3] > 210;
  const aimAt = point => {
    const from = h.camera.position;
    return new T.Raycaster(from, point.clone().sub(from).normalize(), 0, from.distanceTo(point) + .01)
      .intersectObject(h.scene, true)[0];
  };
  let end = -width;
  for (let i = 0; i < title.length; i++) {
    let first = -1, last = -1, sample;
    for (let x = Math.ceil(i * width / title.length); x < Math.ceil((i + 1) * width / title.length); x++) {
      for (let y = 0; y < height; y++) if (ink(x, y)) {
        if (first < 0) first = x;
        last = x;
        sample ??= [x, y];
        break;
      }
    }
    assert(sample && first - end > .04 * width / title.length, '缺字或字间距不足：' + title[i]);
    end = last;
    const [x, y] = sample;
    const point = letters.localToWorld(new T.Vector3((x + .5) / width - .5, .5 - (y + .5) / height, 0));
    assert(aimAt(point)?.object === letters, '从室外看字面被遮挡：' + title[i]);
    const screen = point.clone().project(h.camera);
    assert(Math.abs(screen.x) < .98 && Math.abs(screen.y) < .98, '入口观察点看不全：' + title[i]);
  }

  if (canopy) {
    const centre = letters.getWorldPosition(new T.Vector3()), bounds = new T.Box3().setFromObject(letters);
    assert(Math.abs(centre.x - canopy.axis) < .005 && bounds.min.y >= canopy.minHeight - .002,
      '未按门轴居中或下缘净高不足');
    assert(Math.abs(bounds.max.y + .05 - canopy.ceiling) < .002, '未贴近雨棚底面');
    const underCeiling = new T.Vector3(centre.x, bounds.max.y, centre.z + .06);
    const surface = new T.Raycaster(underCeiling, new T.Vector3(0, 1, 0), 0, .12).intersectObject(h.scene, true)[0];
    assert(surface && Math.abs(surface.point.y - canopy.ceiling) < .002, '标识上方缺少真实天花板');
    return { characters: title.length, centre: centre.x, clearHeight: bounds.min.y };
  }

  const emblem = sign.getObjectByName('丹阳市人民医院院徽');
  const badge = emblem?.children.find(child => child.material?.map?.image);
  const bounds = new T.Box3().setFromObject(sign), logoBounds = new T.Box3().setFromObject(emblem);
  const textBounds = new T.Box3().setFromObject(letters);
  const { a, b } = h.facade.userData.ward.southRecess;
  assert(Math.abs(bounds.getCenter(new T.Vector3()).x - (a[0] + b[0]) / 2) < .01, '院名与院徽的整体未居中');
  assert(badge?.material.map.image.width > 0 && logoBounds.max.x + .5 < textBounds.min.x
    && aimAt(badge.getWorldPosition(new T.Vector3()))?.object === badge, '左侧实际院徽缺失或被遮挡');
  const supports = h.facade.getObjectByName('15F 框架').parent;
  let anchors = 0;
  for (const post of sign.children.filter(o => o.isMesh && o !== letters && o.position.y - o.scale.y / 2 < .001)) {
    const p = post.getWorldPosition(new T.Vector3());
    const hit = new T.Raycaster(p, new T.Vector3(0, -1, 0), 0, 1).intersectObject(supports, true)[0];
    assert(hit && Math.abs(hit.point.y - sign.position.y) < .002, '支座下面缺少屋面或横梁');
    anchors++;
  }
  assert(anchors === 4, '缺少楼顶支座');
  return { characters: title.length, anchors, centre: bounds.getCenter(new T.Vector3()).x };
})`;

const results = [];
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  try {
    await browser.navigate(origin);
    for (const key of selection) {
      const result = await browser.evaluate(check + '(' + JSON.stringify(cases[key]) + ')');
      const screenshot = await browser.capture('exterior-' + key + '-name-' + (mobile ? 'mobile' : 'desktop'));
      results.push({ key, mobile, ...result, screenshot });
    }
    assert.deepEqual(browser.errors, []);
  } finally { await browser.close(); }
}
console.log(JSON.stringify(results));

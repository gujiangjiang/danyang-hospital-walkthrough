import assert from 'node:assert/strict';
import { browserSession } from '../../shared/browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const cases = {
  tower: {
    model: '住院楼 · 楼顶院名', title: '丹阳市人民医院',
    pose: [1, 34.8, 51.7, 34.8, 24.72, -.35, 1.185], minThickness: .23,
  },
  inpatient: {
    model: '门外雨棚 · 内科大楼', title: '内科大楼',
    pose: [1, 41.562, 44.5, 41.562, 35.861, -.182, .615], minThickness: .13,
    canopy: { axis: 41.562, front: 36.021, roof: 7.03, ceiling: 6.70 },
  },
  emergency: {
    model: '门外雨棚 · 急诊部', title: '急诊部',
    pose: [1, 30.38, 50.85, 17.35, 46.31, -.35, .194], minThickness: .075,
    canopy: { axis: 17.35, front: 46.47, roof: 3.69, ceiling: 3.4715 },
  },
};
const selection = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(cases);
for (const key of selection) assert(Object.hasOwn(cases, key), '未知的外部标识：' + key);

const check = `(async ({ model, title, pose, canopy, minThickness }) => {
  const h = window.__hospital, T = await import('/node_modules/three/build/three.module.js');
  const assert = (ok, message) => { if (!ok) throw Error(title + '：' + message); };
  assert(await h.go(...pose) !== false, '外部观察点无法到达');
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  h.scene.updateMatrixWorld(true);
  const sign = h.scene.getObjectByName(model), letters = sign?.getObjectByName(title);
  assert(letters?.geometry.type === 'ExtrudeGeometry' && !letters.material.transparent && !letters.material.alphaTest,
    '建筑字样须有按字形挤出的实体');
  const textBounds = new T.Box3().setFromObject(letters);
  const thickness = textBounds.max.z - textBounds.min.z;
  assert(thickness >= minThickness, '建筑字样实体厚度不足');
  if (canopy) {
    const centre = textBounds.getCenter(new T.Vector3());
    assert(Math.abs(centre.x - canopy.axis) < .005, '未按雨棚自身中轴居中');
    assert(textBounds.min.y > canopy.roof && Math.abs(canopy.front - textBounds.max.z - .16) < .005,
      '字样须位于雨棚顶面之上，并较前沿内退16厘米');
    const x = centre.x, z = canopy.front - .10;
    const surface = (y, direction) => new T.Raycaster(new T.Vector3(x, y, z), new T.Vector3(0, direction, 0), 0, .22)
      .intersectObject(h.scene, true)[0]?.point.y;
    assert(Math.abs(surface(canopy.roof + .12, -1) - canopy.roof) < .002, '标识下面缺少现有雨棚顶面');
    assert(Math.abs(surface(canopy.ceiling - .12, 1) - canopy.ceiling) < .002, '雨棚下方须保留原天花净空');
  }
  const aimAt = point => {
    const from = h.camera.position;
    return new T.Raycaster(from, point.clone().sub(from).normalize(), 0, from.distanceTo(point) + .01)
      .intersectObject(h.scene, true)[0];
  };
  const vertices = letters.geometry.getAttribute('position');
  const { min, max } = letters.geometry.boundingBox;
  const width = max.x - min.x;
  const glyphs = [...title].map(() => ({ front: [], left: Infinity, right: -Infinity, sides: 0 }));
  for (let i = 0; i < vertices.count; i += 3) {
    const a = new T.Vector3().fromBufferAttribute(vertices, i);
    const b = new T.Vector3().fromBufferAttribute(vertices, i + 1);
    const c = new T.Vector3().fromBufferAttribute(vertices, i + 2);
    const mid = a.clone().add(b).add(c).multiplyScalar(1 / 3);
    const index = Math.floor((mid.x - min.x) * glyphs.length / width);
    const glyph = glyphs[T.MathUtils.clamp(index, 0, glyphs.length - 1)];
    if ([a, b, c].every(point => Math.abs(point.z - max.z) < .001)) {
      glyph.left = Math.min(glyph.left, a.x, b.x, c.x);
      glyph.right = Math.max(glyph.right, a.x, b.x, c.x);
      glyph.front.push(letters.localToWorld(mid));
    } else if (Math.max(a.z, b.z, c.z) - Math.min(a.z, b.z, c.z) > thickness * .9) glyph.sides++;
  }
  let end = -Infinity;
  for (const [i, glyph] of glyphs.entries()) {
    const character = title[i];
    assert(glyph.front.length && glyph.sides > 0 && glyph.left - end > .035 * width / title.length,
      '缺少字面、贯通侧面或字间距：' + character);
    end = glyph.right;
    const sample = glyph.front.find(point => {
      const screen = point.clone().project(h.camera);
      return Math.abs(screen.x) < .98 && Math.abs(screen.y) < .98 && aimAt(point)?.object === letters;
    });
    assert(sample, '室外观察点看不到字面：' + character);
    for (const [z, side] of [[textBounds.max.z, 1], [textBounds.min.z, -1]]) {
      const from = new T.Vector3(sample.x, sample.y, z + side * .04);
      const hit = new T.Raycaster(from, new T.Vector3(0, 0, -side), 0, .05).intersectObject(letters)[0];
      assert(hit && Math.abs(hit.point.z - z) < .002, '实体正面或背面缺失：' + character);
    }
  }

  if (canopy) return { characters: title.length, centre: canopy.axis, roof: canopy.roof, thickness };

  const emblem = sign.getObjectByName('丹阳市人民医院院徽');
  const badge = emblem?.children.find(child => child.material?.map?.image);
  const casing = emblem?.getObjectByName('院徽实体壳体');
  assert(casing, '院徽缺少实体壳体');
  const casingBounds = new T.Box3().setFromObject(casing);
  const badgeThickness = casingBounds.max.z - casingBounds.min.z;
  const side = casingBounds.getCenter(new T.Vector3());
  side.x = casingBounds.max.x + .06;
  assert(badgeThickness >= .30 && new T.Raycaster(side, new T.Vector3(-1, 0, 0), 0, .08).intersectObject(casing).length,
    '院徽缺少加厚的实体侧边');
  const bounds = new T.Box3().setFromObject(sign), logoBounds = new T.Box3().setFromObject(emblem);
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
  return { characters: title.length, anchors, centre: bounds.getCenter(new T.Vector3()).x, thickness, badgeThickness };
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

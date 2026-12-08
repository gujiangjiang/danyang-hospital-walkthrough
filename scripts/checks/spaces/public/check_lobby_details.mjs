import { MAT } from '../../../../src/render/materials/palette.js';

// Test the visible installed scene, not just a window material or a column's
// data polygon. The old checks accepted opaque masonry behind clear panes.
export function checkLobbyDetails(h, THREE, geometry) {
  const assert = (value, message) => { if (!value) throw new Error(message); };
  const { polygonEdges, span } = geometry;
  const meshes = [], grilles = [];
  h.scene.updateMatrixWorld(true);
  h.scene.traverseVisible(object => {
    if (object.isMesh) meshes.push(object);
    if (object.userData.lobbySupplyGrille) grilles.push(object);
  });
  const ray = (from, direction, far) => new THREE.Raycaster(new THREE.Vector3(...from),
    new THREE.Vector3(...direction), 0, far).intersectObjects(meshes, false);
  const result = { clearPaneRays: 0, pierFaceRays: 0, pierJunctionRays: 0, sleeveFaceRays: 0, grilleRays: 0, plenumRays: 0 };
  for (const window of h.built[1].floor.windows.filter(w => w.lobbyWindow)) {
    const width = window.b[0] - window.a[0], divisions = Math.ceil(width / 1.30);
    for (let pane = 0; pane < divisions; pane++) for (const t of [.25, .75]) {
      const x = window.a[0] + (pane + t) / divisions * width;
      for (const y of [5.57, 6.16, 6.85]) for (const side of [-1, 1]) {
        const hits = ray([x, y, side > 0 ? 23.50 : 22.40], [0, 0, -side], 1.10)
          .filter(hit => hit.point.z > 22.642 && hit.point.z < 23.196);
        const glass = hits.filter(hit => hit.object.material.transparent && hit.object.material.opacity < .3);
        assert(glass.length === 1, `内窗玻璃须为一层双向通视面：${[x, y, side]}`);
        assert(!glass[0].object.material.depthWrite, '内窗玻璃不可写入不透明深度');
        assert(!hits.some(hit => !hit.object.material.transparent), `内窗后方仍有不透明墙体：${[x, y, side]}`);
        result.clearPaneRays++;
      }
    }
  }
  const box = polygon => new THREE.Box2().setFromPoints(polygon[0].map(([x, z]) => new THREE.Vector2(x, z)));
  for (const [x, z] of [[34.91, 25.04], [48.78, 25.04], [35.06, 29.60], [48.63, 29.60]]) {
    const columns = h.built.slice(0, 2).map(world => world.floor.columns.find(p => geometry.inPolygon(p, x, z)));
    assert(columns.every(Boolean), '门厅侧柱缺失');
    const lower = box(columns[0]), upper = box(columns[1]);
    assert(lower.min.distanceTo(upper.min) < .001 && lower.max.distanceTo(upper.max) < .001, '门厅包柱完成面跨层错位');
    for (const [a, b] of polygonEdges(columns[0])) {
      const edge = span(a, b), nx = -edge.dz, nz = edge.dx;
      for (const t of [.17, .5, .83]) {
        const at = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        for (const y of [.25, 1.25, 3.5, 4.25, 4.48, 4.495, 4.505, 4.52, 4.75, 5.7, 7.35]) {
          const hits = ray([at[0] + nx * .15, y, at[1] + nz * .15], [-nx, 0, -nz], .158)
            .filter(hit => !hit.object.material.transparent);
          // A joining wall can be closer than the pier's hidden face.
          assert(hits.length > 0, `门厅柱面或跨层接缝镂空：${[...at, y]}`);
          result.pierFaceRays++;
          if (y > 4.4 && y < 4.6) result.pierJunctionRays++;
        }
      }
    }
  }
  const lobby = h.built[0];
  for (const [side, left, north, right, south] of [['西', 37.753, 22.081, 39.044, 23.897],
    ['东', 44.903, 22.030, 46.296, 23.948]]) {
    let sleeve;
    lobby.group.traverseVisible(object => {
      if (object.name === `探视门厅 · ${side}侧整体圆角包柱`) sleeve = object;
    });
    assert(sleeve, '图纸装饰包柱缺失：' + side);
    const fit = new THREE.Box3().setFromObject(sleeve);
    assert([fit.min.x - left, fit.min.z - north, fit.max.x - right, fit.max.z - south].every(d => Math.abs(d) < .002),
      '包柱外缘须与建筑14完成面一致：' + side);
    assert(lobby.collision.clear(left + .006, north + .006, .002, false)
      && !lobby.collision.clear(left + .10, north + .10, .002, false), '圆角轮廓与碰撞须一致：' + side);
    const x = (left + right) / 2, z = (north + south) / 2;
    for (const y of [.055, .52, .967, 1.55, 3.24, 4.46]) {
      const rays = [[left - .07, z, 1, 0], [right + .07, z, -1, 0],
        [x, north - .07, 0, 1], [x, south + .07, 0, -1]];
      for (const [px, pz, dx, dz] of rays) {
        const hit = ray([px, y, pz], [dx, 0, dz], .09).find(value => value.object.parent === sleeve);
        assert(hit && Math.abs(hit.distance - .07) < .002, '包柱完成面须连续围合：' + [side, y, dx, dz]);
        result.sleeveFaceRays++;
      }
    }
  }
  assert(grilles.length === 3, '窗下三跨侧送风口未完整加载');
  for (const object of grilles) {
    const spec = object.userData.lobbySupplyGrille;
    assert(spec.low > 3.18 && spec.high < 4.5, '侧送风口越过窗下墙带');
    let cavity = 0;
    for (let i = 0; i < 20; i++) {
      const x = spec.x + spec.width * .13, y = spec.low + .027 + i * .010;
      const hit = ray([x, y, spec.z + .14], [0, 0, -1], .21).find(v => !v.object.material.transparent);
      assert(hit && hit.object.parent === object, '风口内仍有实心白墙或百叶缺失');
      if (hit.object.material === MAT.darkMetal) { cavity++; result.plenumRays++; }
      result.grilleRays++;
    }
    assert(cavity > 0, '侧送风口没有可见的百叶间隙与暗腔');
  }
  assert(h.built[1].detailRoot || !h.stream, '透过内窗看到的二层房间未加载');
  return result;
}

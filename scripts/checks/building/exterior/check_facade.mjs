import { REVIEW_VIEWS } from '../../shared/review-viewpoints.mjs';

// Probe the installed triangles from oblique directions, across both sides of
// a wall/slab junction. Checking only the plan cannot see an open roof return.
export function checkExteriorJoints(h, THREE, polygonEdges, facadeSegments, inPolygon) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  h.scene.updateMatrixWorld(true);
  const result = { junctionRays: 0, slabTopRays: 0, setbackRays: 0, slabUndersides: 0, overhangUndersides: 0 };
  for (const b of h.built) {
    const nextSlab = h.built[b.floor.id]?.floor.structureSlab
      ?? h.facade.userData.ward.profiles.find(p => p.floors.includes(b.floor.id + 1))?.slab ?? [];
    const overheadSlabs = [...nextSlab, ...b.floor.terraceRoofs];
    for (const poly of [...b.floor.walls, ...b.floor.columns.filter((p, i) => !b.floor.canopyColumnIndices?.includes(i))]) {
      const faces = polygonEdges(poly).flatMap(([a, c]) => facadeSegments(a, c, b.floor.facade)).filter(f => f.outside);
      for (const { a, b: c } of faces) {
        const dx = c[0] - a[0], dz = c[1] - a[1], length = Math.hypot(dx, dz);
        if (length < .65) continue;
        const tangent = new THREE.Vector3(dx / length, 0, dz / length);
        const normal = new THREE.Vector3(-tangent.z, 0, tangent.x);
        if (b.floor.id > 1) for (const t of [.19, .51, .83]) for (const skew of [-.6, 0, .6]) {
          const at = new THREE.Vector3(a[0] + dx * t, b.floor.y - .002, a[1] + dz * t);
          const from = at.clone().addScaledVector(normal, .07).addScaledVector(tangent, skew * .07);
          if (b.floor.structureSlab.some(p => inPolygon(p, from.x, from.z))) continue;
          from.y -= .06;
          const hit = new THREE.Raycaster(from, at.clone().sub(from).normalize(), 0, .16)
            .intersectObject(h.scene, true).find(hit => !hit.object.material.transparent);
          assert(hit, `外墙脚/楼板上沿向上斜视透缝：${b.floor.id}F / ${at.toArray()} / ${skew}`);
          result.slabTopRays++;
        }
        for (const t of [.19, .51, .83]) for (const y of [4.195, 4.214]) {
          for (const angle of [-.85, 0, .85]) {
            const at = new THREE.Vector3(a[0] + dx * t, b.floor.y + y, a[1] + dz * t);
            const from = at.clone().addScaledVector(normal, .07).addScaledVector(tangent, angle * .07);
            if (y > 4.21 && overheadSlabs.some(p => inPolygon(p, from.x, from.z))) {
              // This horizontal ray starts inside an overhanging solid slab.
              // Its old "hit" was the wall's hidden 12 mm overlap. Verify the
              // actual soffit from below instead of requiring that overlap.
              const below = from.clone(); below.y = b.floor.y + 4.18;
              const hit = new THREE.Raycaster(below, new THREE.Vector3(0, 1, 0), 0, .06)
                .intersectObject(h.scene, true).find(hit => !hit.object.material.transparent);
              assert(hit && Math.abs(hit.point.y - b.floor.y - 4.21) < .001,
                '外挑楼板必须保留真实底面');
              result.overhangUndersides++;
              continue;
            }
            const hit = new THREE.Raycaster(from, at.clone().sub(from).normalize(), 0, .16)
              .intersectObject(h.scene, true).find(hit => !hit.object.material.transparent);
            assert(hit, `外墙/楼板斜视透缝：${b.floor.id}F / ${at.toArray()} / ${angle}`);
            result.junctionRays++;
          }
        }
      }
    }
    for (const poly of b.floor.structureSlab) {
      // The front of each plate is outside all stair and lobby openings.
      const ring = poly[0];
      const x = ring.reduce((sum, p) => sum + p[0], 0) / ring.length;
      const z = ring.reduce((sum, p) => sum + p[1], 0) / ring.length;
      const hit = new THREE.Raycaster(new THREE.Vector3(x, b.floor.y - .4, z),
        new THREE.Vector3(0, 1, 0), 0, .2).intersectObject(b.group, true)[0];
      assert(hit && Math.abs(hit.point.y - b.floor.y + .29) < .002, '楼板侧面和底面必须同高闭合');
      result.slabUndersides++;
    }
  }
  for (const x of [36, 38, 45, 47]) for (const y of [8.705, 8.712, 8.716, 8.74, 8.99]) {
    for (const skew of [-.3, 0, .3]) {
      const ray = new THREE.Raycaster(new THREE.Vector3(x, y, 33), new THREE.Vector3(skew, 0, -1).normalize(), 0, 4);
      assert(ray.intersectObject(h.scene, true).some(hit => !hit.object.material.transparent), '住院入口上部退台缺屋面收边');
      result.setbackRays++;
    }
  }
  return result;
}

export function checkUpperFacade(h, THREE, polygonEdges) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const model = h.facade.userData.ward;
  const result = { floors: 0, windows: 0, solidBands: 0, cornerRays: 0, roofSamples: 0,
    lightwellRays: 0, courtFloorRays: 0, southSlotRays: 0, beamRays: 0, beamSectionRays: 0, windowAxes: 0,
    northReturns: 0, northeastRays: 0, westRays: 0, northwestRays: 0, southeastRays: 0, basementWestRays: 0, flueRays: 0,
    views: 0, walkingSamples: 0, approachEdgeRays: 0 };
  h.scene.updateMatrixWorld(true);
  const ray = (at, direction, far, root = h.facade) => new THREE.Raycaster(
    new THREE.Vector3(...at), new THREE.Vector3(...direction), 0, far).intersectObject(root, true);
  const profiles = new Map(model.profiles.flatMap(p => p.floors.map(f => [f, p])));
  assert(profiles.size === 14 && profiles.has(0), '须有 B1 与 4–16F 的独立框架');
  for (const [x, z] of [[12.6, 24], [13.4, 24.4], [10.4, 27.9], [9.3, 18.2]]) {
    const paving = ray([x, .02, z], [0, -1, 0], .15, h.scene)[0];
    assert(paving && Math.abs(paving.point.y + .023) < .003, `天井须有首层实体铺地：${x}, ${z}`);
    result.courtFloorRays++;
    assert(!ray([x, .02, z], [0, 1, 0], 82, h.scene).some(hit => !hit.object.material.transparent),
      `采光井须从首层贯通至天空：${x}, ${z}`);
    result.lightwellRays++;
  }
  const basement = h.facade.getObjectByName('B1 框架');
  assert(basement.position.y === -4.5 && Math.abs(ray([23, -4, 13], [0, -1, 0], 1, basement)[0]?.point.y + 4.5) < .002,
    '地下层须有 −4.500 m 实际楼面');
  const westEdge = profile => profile.footprint.flatMap(([outer]) => outer)
    .filter(([x]) => x === 5.878).map(([, z]) => z).sort((a, b) => a - b);
  const basementWest = JSON.stringify(westEdge(profiles.get(0)));
  for (let floor = 4; floor <= 14; floor++)
    assert(basementWest === '[-0.124,15.688]' && basementWest === JSON.stringify(westEdge(profiles.get(floor))),
      `B1 西墙须与 ${floor}F 齐平`);
  for (const z of [1.2, 8.3, 14.8]) {
    const wall = ray([5.45, -3, z], [1, 0, 0], .8, basement)[0];
    assert(wall && Math.abs(wall.point.x - 5.878) < .002 && !h.basement.collision.clear(3.5, z),
      `B1 西侧不得保留旧梯厅凸出：${z}`);
    result.basementWestRays++;
  }
  const lowAxes = new Set(h.built[2].floor.windows.filter(w => w.outside && w.type === 'window')
    .map(w => JSON.stringify([w.a, w.b])));
  for (let floor = 4; floor <= 16; floor++) {
    const shell = h.facade.getObjectByName(`${floor}F 框架`);
    const y = shell.position.y;
    assert(y === (floor - 1) * 4.5, `${floor}F 层高未对齐 1–3F`);
    const { windows, footprint } = profiles.get(floor);
    for (const w of windows) {
      const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], length = Math.hypot(dx, dz);
      const normal = new THREE.Vector3(-dz / length, 0, dx / length);
      if (floor <= 15 && w.axis) {
        const [[ax, az], [bx, bz]] = w.axis;
        const originalWidth = Math.hypot(bx - ax, bz - az);
        const southeast = w.id?.startsWith('southeast-diagonal');
        const width = southeast ? (originalWidth < 4.30 ? 3.80 : 4.10) : originalWidth;
        assert(lowAxes.has(JSON.stringify(w.axis)) && Math.abs(width - length) < .003,
          `${floor}F 窗宽与低层开口或实拍比例不符`);
        const drift = ((w.a[0] + w.b[0] - ax - bx) * dx + (w.a[1] + w.b[1] - az - bz) * dz) / (2 * length);
        assert(Math.abs(drift) < .002 && w.panes === (southeast ? 3 : Math.ceil(originalWidth / 1.3)),
          `${floor}F 窗位或分格与原窗轴不符`);
        result.windowAxes++;
      }
      const mid = (w.sill + w.head) / 2;
      for (const [height, material] of [[mid, '塔楼外观反射窗'], [w.sill - .14, '塔楼白色外墙'], [w.head + .2, '塔楼白色外墙']]) {
        const at = new THREE.Vector3(w.a[0] + dx * .27, y + height, w.a[1] + dz * .27);
        const hit = ray(at.addScaledVector(normal, .35).toArray(), normal.clone().negate().toArray(), .68)[0];
        assert(hit?.object.material.name === material,
          `塔楼窗洞或上下墙带缺失：${floor}F / ${w.a} / ${height} / ${hit?.object.material.name}`);
        if (height === mid) result.windows++; else result.solidBands++;
      }
    }
    const extra = windows.filter(w => w.id === 'northeast-small');
    assert(extra.length === (floor <= 15 ? 1 : 0) && extra.every(w => w.a[1] === 5.19 && w.b[1] === 5.19
      && w.a[0] === 64.58 && w.b[0] === 63.58), `${floor}F 东北小窗须落在内侧北向墙面`);
    const wall = '塔楼白色外墙', glass = '塔楼外观反射窗';
    for (const [x, z, dx, dz, material] of [
      [64.34, 4.84, 0, 1, floor <= 15 ? glass : wall],
      [65.62, 6.01, 0, 1, wall],
      [65.48, 5.77, -1, 0, wall],
      [63.47, 3, -1, 0, wall],
    ]) {
      const hit = ray([x, y + 1.68, z], [dx, 0, dz], .65)[0];
      assert(hit?.object.material.name === material, `${floor}F 东北窗洞或相邻实墙错误：${x}, ${z}`);
      result.northeastRays++;
    }
    for (const x of [7.39, 10.80, 13.87]) {
      const north = ray([x, y + 1.68, -.47], [0, 0, 1], .65)[0];
      assert(north?.object.material.name === glass, `${floor}F 西北北向三列窗须对齐低层窗轴`);
      result.northwestRays++;
    }
    for (const height of [2, 4.45]) {
      const front = ray([16.25, y + height, -1.65], [0, 0, 1], .5)[0];
      assert(front && Math.abs(front.point.z + 1.308) < .003, `${floor}F 烟道北面须跨过楼板接缝`);
      result.flueRays++;
    }
    for (const [dx, dz, face] of [[-1, 0, 15.819], [1, 0, 16.677], [0, -1, -1.081], [0, 1, -.124]]) {
      const inside = ray([16.25, y + 2, -.60], [dx, 0, dz], .65)[0];
      assert(inside && Math.abs((dx ? inside.point.x : inside.point.z) - face) < .003,
        `${floor}F 烟道内壁错位或缺失：${face}`);
      result.flueRays++;
    }
    if (floor >= 15) {
      const side = ray([17.27, y + 2, -.60], [-1, 0, 0], .5)[0];
      assert(side && Math.abs(side.point.x - 16.919) < .003, `${floor}F 烟道须在退台上方保留完整侧壁`);
      result.flueRays++;
    }
    const west = windows.filter(w => w.a[0] === 5.878 && w.b[0] === 5.878);
    assert(west.length === (floor <= 15 ? 3 : 1) && west.every(w => w.panes === 2), `${floor}F 西墙窗列错误`);
    if (floor <= 15) {
      const diagonal = windows.filter(w => w.id?.startsWith('southwest-diagonal'));
      assert(diagonal.length === 2 && diagonal.every(w => w.panes === 3), `${floor}F 西南斜面须有两组宽窗`);
      for (const [x, z, dx, dz, material] of [
        [5.53, 3.25, 1, 0, glass], [5.53, 6.25, 1, 0, glass], [5.53, 9.25, 1, 0, glass],
        [5.53, 12.28, 1, 0, wall], [7.32, 16.04, 0, -1, glass], [16.10, 23.85, 1, 0, wall],
      ]) {
        const hit = ray([x, y + 1.68, z], [dx, 0, dz], .68)[0];
        assert(hit?.object.material.name === material, `${floor}F 西侧窗列或西南返面错误：${x}, ${z}`);
        result.westRays++;
      }
      const southeast = windows.filter(w => w.id?.startsWith('southeast-diagonal'));
      assert(southeast.length === 2 && southeast.every(w => w.panes === 3), `${floor}F 东南斜面须有两组三分格宽窗`);
      for (const [x, z, dx, dz, material] of [
        [56.76, 19.51, -Math.SQRT1_2, -Math.SQRT1_2, wall],
        [61.34, 16.07, 0, -1, glass], [64.23, 16.07, 0, -1, wall],
      ]) {
        const hit = ray([x, y + 1.68, z], [dx, 0, dz], .68)[0];
        assert(hit?.object.material.name === material, `${floor}F 东南两组窗间墙或短面开孔错误：${x}, ${z}`);
        result.southeastRays++;
      }
    }
    for (const poly of footprint) for (const [a, b] of polygonEdges(poly)) {
      const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
      if (length < .08) continue;
      const normal = new THREE.Vector3(-dz / length, 0, dx / length);
      const tangent = new THREE.Vector3(dx / length, 0, dz / length);
      for (const fraction of [.02 / length, 1 - .02 / length]) for (const skew of [-.5, 0, .5]) {
        const at = new THREE.Vector3(a[0] + dx * fraction, y + 3.14, a[1] + dz * fraction);
        const from = at.clone().addScaledVector(normal, .12).addScaledVector(tangent, skew * .12);
        const hit = new THREE.Raycaster(from, at.clone().sub(from).normalize(), 0, .3).intersectObject(h.facade, true)[0];
        assert(hit && hit.point.distanceTo(at) < .015, `塔楼转角或天井返边透缝：${floor}F / ${at.toArray()}`);
        result.cornerRays++;
      }
    }
    if (floor >= 7 && floor <= 15) {
      for (const x of [33, 36.6]) {
        assert(!ray([x, y - .3, 23.65], [0, 1, 0], 4.85).length, `${floor}F 南槽不能有楼板或平台`);
        assert(!ray([x, y - .3, 24.09], [0, 1, 0], 4.85).length, `${floor}F 横梁内侧须保留竖向净空`);
        const back = ray([x, y + 2.8, 25], [0, 0, -1], 3)[0];
        assert(back && Math.abs(back.point.z - 22.74) < .025, `${floor}F 南槽后墙须沿柱排内退`);
        result.southSlotRays += 3;
      }
      const front = ray([34.8, y + 4, 25], [0, 0, -1], .4)[0];
      assert(Math.abs((front?.point.z ?? Infinity) - 24.72) < .003, `${floor}F 南槽横梁须与外立面齐平`);
      result.beamRays++;
      const soffit = ray([34.8, y + 3.1, 24.45], [0, 1, 0], .7)[0];
      const top = ray([34.8, y + 4.75, 24.45], [0, -1, 0], .4)[0];
      const inner = ray([34.8, y + 4, 23.85], [0, 0, 1], .55)[0];
      assert(Math.abs((soffit?.point.y ?? Infinity) - (y + 3.5)) < .003
        && Math.abs((top?.point.y ?? Infinity) - (y + 4.5)) < .003
        && Math.abs((inner?.point.z ?? Infinity) - 24.17) < .003,
        `${floor}F 南槽横梁实体截面须为 1.00 × 0.55 m`);
      result.beamSectionRays += 3;
    }
    if (floor < 15) {
      const step = ray([42.42, y + 2, -.9], [-1, 0, 0], .5)[0];
      assert(step && Math.abs(step.point.x - 42.091) < .002, `${floor}F 北立面折角与照片不符`);
      result.northReturns++;
    }
    result.floors++;
  }
  for (const [x, z] of [[16.25, -.60], [15.92, -.97], [16.57, -.97], [15.92, -.23], [16.57, -.23]]) {
    assert(!ray([x, 13.20, z], [0, 1, 0], 60).length, `烟道须从 4F 楼板贯通至 16F 屋顶：${x}, ${z}`);
    result.flueRays++;
  }
  for (const [x, z, roof] of [[12, 3, 72], [16.25, -1.20, 72], [48, 7, 72], [23, 8, 67.5],
    [39, -.5, 63], [45, 0, 63], [45, 1, 67.5]]) {
    const hit = ray([x, 76, z], [0, -1, 0], 16)[0];
    assert(hit && Math.abs(hit.point.y - roof) < .003, `顶部退台或独立屋面不正确：${x}, ${z}`);
    result.roofSamples++;
  }
  assert(new THREE.Raycaster(new THREE.Vector3(13, 31.36, 23.5), new THREE.Vector3(1, 0, 0), 0, 4)
    .intersectObject(h.facade, true).length, '天井侧须有高层立面');
  const approach = h.built[0].floor.exteriorPlazas.find(p => p.id === 'facade-approach');
  for (const [a, b] of polygonEdges(approach.polygon)) {
    if (Math.max(a[1], b[1]) <= approach.origin[1] + .1) continue;
    const outward = new THREE.Vector3(a[1] - b[1], 0, b[0] - a[0]).normalize();
    for (const t of [.05, .5, .95]) for (const offset of [.02, -.08]) {
      const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
      const y = approach.y + (x - approach.origin[0]) * approach.grade[0]
        + (z - approach.origin[1]) * approach.grade[1];
      const at = new THREE.Vector3(x, y + offset, z), from = at.clone().addScaledVector(outward, .04);
      const hits = new THREE.Raycaster(from, outward.clone().negate(), 0, .08).intersectObject(h.built[0].group, true);
      const meetsGround = Math.abs(y + .35) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6;
      assert(offset > 0 || meetsGround ? !hits.length : hits.length,
        '外观步道仅在外露边保留实体收边，与场地齐平的末端不得残留内部侧壁');
      result.approachEdgeRays++;
    }
  }
  const name = '住院楼15层外观', pose = REVIEW_VIEWS[name];
  assert(!h.built[0].floor.views.some(view => view.name === name), '外观检查机位不得混入房间目录');
  assert(h.built[0].collision.clear(pose[1], pose[2]), '外观检查机位不可站立');
  h.go(...pose);
  assert(Math.hypot(h.player.position.x - pose[1], h.player.position.z - pose[2]) < .001, '外观独立检查机位无法到达');
  result.views++;
  h.go(1, 42, 51.7, 42, 32, -.35);
  for (const next of [[42, 32], [42, 51.7]]) {
    const p = h.player.position, distance = Math.abs(p.z - next[1]), count = Math.ceil(distance / .025);
    h.player.yaw = p.z > next[1] ? 0 : Math.PI;
    h.player.keys.add('KeyW'); h.player.keyDeadline = Infinity;
    for (let i = 0; i < count; i++) {
      h.player.speed = 1.72;
      h.player.update(distance / count / 1.72, h.staircases.navigation(h.built[0], p), false);
      result.walkingSamples++;
    }
    assert(Math.abs(p.z - next[1]) < .001, '外观步道必须可实际往返住院平台');
  }
  h.player.resetInput();
  assert(h.camera.far > 250 && h.scene.fog.far > 200, '高层与天空不得被近裁远裁截断');
  return result;
}

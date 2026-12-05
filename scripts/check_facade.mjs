// Probe the installed triangles from oblique directions, across both sides of
// a wall/slab junction. Checking only the plan cannot see an open roof return.
export function checkExteriorJoints(h, THREE, polygonEdges, facadeSegments, inPolygon) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  h.scene.updateMatrixWorld(true);
  const result = { junctionRays: 0, slabTopRays: 0, setbackRays: 0, slabUndersides: 0 };
  for (const b of h.built) {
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
  const model = h.facade.userData.exteriorTower;
  const result = { floors: 0, windows: 0, solidBands: 0, cornerRays: 0, roofSamples: 0, views: 0, walkingSamples: 0, approachEdgeRays: 0 };
  assert(model.firstFloor === 4 && model.lastFloor === 15 && model.roof === 53.1, '须补齐4–15F十二个标准层');
  h.scene.updateMatrixWorld(true);
  for (let floor = 4; floor <= 15; floor++) {
    const y = model.base + (floor - 4) * model.storey;
    for (const w of model.windows) {
      const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], length = Math.hypot(dx, dz);
      const normal = new THREE.Vector3(-dz / length, 0, dx / length);
      for (const [height, material] of [[1.36, '塔楼外观反射窗'], [.70, '塔楼白色外墙'], [2.90, '塔楼白色外墙']]) {
        const at = new THREE.Vector3(w.a[0] + dx * .27, y + height, w.a[1] + dz * .27);
        const hit = new THREE.Raycaster(at.addScaledVector(normal, .35), normal.clone().negate(), 0, .75)
          .intersectObject(h.facade, true)[0];
        assert(hit?.object.material.name === material || floor === 4 && height === .70
          && hit?.object.material.name === '塔楼与裙房收边', `塔楼窗洞或上下墙带缺失：${floor}F / ${w.a} / ${height}`);
        if (height === 1.36) result.windows++; else result.solidBands++;
      }
    }
    for (const poly of model.footprint) for (const [a, b] of polygonEdges(poly)) {
      const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
      if (length < .08) continue;
      const normal = new THREE.Vector3(-dz / length, 0, dx / length);
      const tangent = new THREE.Vector3(dx / length, 0, dz / length);
      for (const fraction of [.02 / length, 1 - .02 / length]) for (const skew of [-.5, 0, .5]) {
        const at = new THREE.Vector3(a[0] + dx * fraction, y + 1.36, a[1] + dz * fraction);
        const from = at.clone().addScaledVector(normal, .12).addScaledVector(tangent, skew * .12);
        const hit = new THREE.Raycaster(from, at.clone().sub(from).normalize(), 0, .3).intersectObject(h.facade, true)[0];
        assert(hit && hit.point.distanceTo(at) < .015, `塔楼转角或天井返边透缝：${floor}F / ${at.toArray()}`);
        result.cornerRays++;
      }
    }
    result.floors++;
  }
  for (const [x, z] of [[21, 15], [45, 18], [58, 5]]) {
    const hit = new THREE.Raycaster(new THREE.Vector3(x, 52.7, z), new THREE.Vector3(0, 1, 0), 0, .5)
      .intersectObject(h.facade, true)[0];
    assert(hit && Math.abs(hit.point.y - 52.88) < .002, '塔楼须有连续封闭屋顶'); result.roofSamples++;
  }
  assert(!new THREE.Raycaster(new THREE.Vector3(12.6, 15, 24), new THREE.Vector3(0, 1, 0), 0, 45)
    .intersectObject(h.facade, true).length, '天井不得被高层或屋顶填平');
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
      assert(offset > 0 ? !hits.length : hits.length, '外观步道收边须低于路面并保持实体厚度');
      result.approachEdgeRays++;
    }
  }
  for (const name of ['住院楼15层外观', '天井侧外立面']) {
    const f = h.built[0].floor, index = f.views.findIndex(v => v.name === name);
    assert(index >= 0 && h.built[0].collision.clear(f.views[index].x, f.views[index].z), '外观观察点不可站立');
    h.ui.guide(1); document.querySelectorAll('#viewList button')[index].click();
    assert(!document.getElementById('guide').open && Math.hypot(h.player.position.x - f.views[index].x,
      h.player.position.z - f.views[index].z) < .001, '外观地图观察点无法跳转'); result.views++;
  }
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

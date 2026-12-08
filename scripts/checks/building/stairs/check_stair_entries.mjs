// Exercise real CAD doorways, landing-to-flight transitions and the installed
// floor geometry. Flight-only navigation cannot detect an inaccessible door.
export function checkStairEntries(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const result = { entries: 0, modes: 0, walkingSamples: 0, floorSamples: 0, basementWalls: 0 };
  const entries = [
    ...[1, 2, 3].map(floor => ({ floor, id: 'LT2', door: [10.939, 2.701],
      route: [[10.939, 3.65], [10.939, 2.0], [11.15, 2.0], [12.30, 2.0]] })),
    { floor: 1, id: 'LT1', door: [48.264, 8.13],
      route: [[48.264, 7.2], [48.264, 9.1], [48.264, 10.8], [49.65, 10.8]] },
    ...[1, 2, 3].map(floor => ({ floor, id: 'LT3', door: floor === 1 ? [14.4, 31.1995] : [14.211, 31.7245],
      route: [[13.3, floor === 1 ? 31.1995 : 31.7245], [15.2, floor === 1 ? 31.1995 : 31.7245],
        [15.2, 30.43], [16.65, 30.43]] })),
  ];
  try {
    for (const entry of entries) {
      const world = h.built[entry.floor - 1], y = world.floor.y;
      const door = world.doors.find(d => Math.hypot(d.x - entry.door[0], d.z - entry.door[1]) < .02);
      assert(door, `缺少原图楼梯门：${entry.floor}F ${entry.id}`);
      for (const mode of ['manual', 'auto']) {
        const [start, next] = entry.route;
        h.go(entry.floor, ...start, ...next);
        const player = h.player, p = player.position;
        door.hold = 0; door.update(1, null, 'manual');
        assert(!h.staircases.navigation(world, p).clear(door.x, door.z), '关闭楼梯门须保留碰撞');
        if (mode === 'manual') door.activate();
        door.update(.5, p, mode);
        assert(door.open === 1, `楼梯门无法开启：${entry.floor}F ${entry.id} ${mode}`);
        const route = [...entry.route.slice(1), ...entry.route.slice(0, -1).reverse()];
        for (const point of route) {
          const distance = Math.hypot(point[0] - p.x, point[1] - p.z), count = Math.ceil(distance / .025);
          player.yaw = Math.atan2(p.x - point[0], p.z - point[1]);
          player.keys.add('KeyW'); player.keyDeadline = Infinity;
          for (let i = 0; i < count; i++) {
            const dt = distance / count / 1.72, previousY = p.y;
            if (mode === 'manual' && Math.hypot(p.x - door.x, p.z - door.z) < door.range) door.activate();
            door.update(dt, p, mode); player.speed = 1.72;
            player.update(dt, h.staircases.navigation(world, p), false);
            assert(Math.abs(p.y - previousY) < .245, '楼梯门口或首级踏步不能跳层');
            result.walkingSamples++;
          }
          assert(Math.hypot(p.x - point[0], p.z - point[1]) < .001,
            `楼梯门口真实行走被挡：${entry.floor}F ${entry.id} ${mode} → ${point}，实际${p.x},${p.z}`);
        }
        assert(Math.abs(p.y - y) < .001, '返回楼梯前室须恢复本层标高');
        player.resetInput(); result.modes++;
      }
      result.entries++;
    }
    h.scene.updateMatrixWorld(true);
    for (const world of h.built) {
      const door = world.doors.find(d => Math.hypot(d.x - 10.939, d.z - 2.701) < .02);
      door.activate(); door.update(.5, null, 'manual');
      h.scene.updateMatrixWorld(true);
      for (const x of [10.55, 10.75, 10.95, 11.15, 11.35]) for (const z of [2.60, 2.63, 2.66, 2.69, 2.72, 2.75]) {
        const hits = new THREE.Raycaster(new THREE.Vector3(x, world.floor.y + .15, z),
          new THREE.Vector3(0, -1, 0), 0, .3).intersectObject(h.scene, true)
          .filter(hit => !hit.object.material.transparent && Math.abs(hit.point.y - world.floor.y) < .0005
            && hit.face.normal.y > .9);
        assert(new Set(hits.map(hit => hit.object.uuid)).size === 1,
          `楼梯门底缺地面或有重叠表面：${world.floor.id}F ${x},${z}`);
        result.floorSamples++;
      }
    }
    for (const id of ['LT1', 'LT2']) {
      const room = h.staircases.group.children.find(o => o.name === `${id} · B1 预留楼梯间`);
      assert(room, '缺少B1预留楼梯间');
      let walls = 0;
      room.traverse(mesh => {
        if (!mesh.isMesh) return;
        const positions = mesh.geometry.getAttribute('position'), normal = mesh.geometry.getAttribute('normal');
        const indices = mesh.geometry.index ? [...mesh.geometry.index.array]
          : Array.from({ length: positions.count }, (_, i) => i);
        const top = indices.filter(index => positions.getY(index) > 4.499);
        if (!top.length) return;
        // The continuous mitred enclosure is an actual polygon, so inspect
        // its vertices instead of relying on a scaled unit-box convention.
        assert(top.every(index => normal.getY(index) < .5),
          'B1墙顶不能与一层地面重合');
        assert(indices.filter(index => Math.abs(normal.getY(index)) < .5).length >= 24, 'B1围护墙须保留侧面');
        walls++;
      });
      assert(walls >= 1, 'B1楼梯围护墙缺失'); result.basementWalls += walls;
    }
    h.go(1, 10.939, 3.05, 10.939, 1.8, 0, -1.1);
    const door = h.built[0].doors.find(d => Math.hypot(d.x - 10.939, d.z - 2.701) < .02);
    door.activate(); door.update(.5, h.player.position, 'manual');
    return result;
  } finally { h.player.resetInput(); }
}

export function checkStairEntryRendering(h, THREE) {
  const floorMeshes = new Set(), basementWalls = new Set();
  const green = new THREE.MeshBasicMaterial({ color: 0x00ff00, toneMapped: false });
  const red = new THREE.MeshBasicMaterial({ color: 0xff0000, toneMapped: false });
  const black = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false });
  const saved = [], previousTarget = h.renderer.getRenderTarget();
  const target = new THREE.WebGLRenderTarget(192, 192);
  const camera = new THREE.PerspectiveCamera(63, 1, .035, 135);
  const counts = { floors: 3, frames: 0, floorPixels: 0, conflictingPixels: 0 };
  h.scene.updateMatrixWorld(true);
  for (const world of h.built) {
    const door = world.doors.find(d => Math.hypot(d.x - 10.939, d.z - 2.701) < .02);
    door.activate(); door.update(.5, null, 'manual');
    const hit = new THREE.Raycaster(new THREE.Vector3(10.939, world.floor.y + .15, 2.66),
      new THREE.Vector3(0, -1, 0), 0, .3).intersectObject(world.group, true)[0];
    if (!hit) throw new Error('LT2入口须有真实楼板');
    floorMeshes.add(hit.object);
  }
  for (const room of h.staircases.group.children.filter(o => o.name.includes('B1 预留楼梯间')))
    room.traverse(o => { if (o.isMesh) basementWalls.add(o); });
  try {
    h.scene.traverse(o => {
      if (!o.isMesh) return;
      saved.push([o, o.material]);
      o.material = floorMeshes.has(o) ? green : basementWalls.has(o) ? red : black;
    });
    h.scene.updateMatrixWorld(true);
    h.renderer.setRenderTarget(target);
    for (const world of h.built) for (let frame = 0; frame < 24; frame++) {
      camera.position.set(10.939 + Math.sin(frame / 23 * Math.PI * 2) * .12,
        world.floor.y + 1.66, 3.35 + frame * .008);
      camera.lookAt(10.939, world.floor.y, 2.66); camera.updateMatrixWorld(true);
      h.renderer.render(h.scene, camera);
      for (const x of [10.62, 10.94, 11.26]) for (const z of [2.62, 2.66, 2.70]) {
        const point = new THREE.Vector3(x, world.floor.y, z).project(camera), pixel = new Uint8Array(4);
        h.renderer.readRenderTargetPixels(target, Math.floor((point.x + 1) * 96),
          Math.floor((point.y + 1) * 96), 1, 1, pixel);
        if (pixel[1] > 200 && pixel[0] < 30 && pixel[2] < 30) counts.floorPixels++;
        else counts.conflictingPixels++;
      }
      counts.frames++;
    }
  } finally {
    for (const [mesh, material] of saved) mesh.material = material;
    h.renderer.setRenderTarget(previousTarget);
    target.dispose(); green.dispose(); red.dispose(); black.dispose();
  }
  if (counts.conflictingPixels || counts.floorPixels !== 648)
    throw new Error('移动视角下楼梯门底地面被重叠墙顶覆盖：' + JSON.stringify(counts));
  return counts;
}

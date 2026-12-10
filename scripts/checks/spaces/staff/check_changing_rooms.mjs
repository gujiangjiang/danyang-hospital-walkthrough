// Validate the installed cabinets against the CAD room cells and wall meshes,
// then flood the actual walking collision map from each original entrance.
export function checkChangingRooms(h, THREE, inPolygon) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const cases = [
    [1, 'ground', [58.149, 1.804], [57.2595, 3.3], 2, 8],
    [2, 'women', [49.966, 17.92], [48.4015, 16.58], 2, 20],
    [2, 'men', [53.962, 15.812], [55.397, 16.665], 1, 5],
    [2, 'dsa-north', [25.29, 30.709], [23.4, 30.5515], 1, 4],
    [2, 'dsa-south', [25.29, 33.152], [23.4, 32.9355], 1, 4],
  ];
  const result = { rooms: 0, banks: 0, compartments: 0, wallRays: 0, reachableDoors: 0 };
  h.scene.updateMatrixWorld(true);
  for (const [floor, id, anchor, entry, banks, compartments] of cases) {
    const world = h.built.find(b => b.floor.id === floor), cabinets = [];
    const room = world.floor.rooms.find(poly => inPolygon(poly, ...anchor));
    world.group.traverse(o => { if (o.userData.changingLocker?.id === id) cabinets.push(o); });
    assert(cabinets.length === banks && cabinets.reduce((n, o) => n + o.userData.lockerBank.compartments, 0) === compartments,
      '更衣柜覆盖或原图分格数错误：' + id);
    const ring = room[0], xs = ring.map(p => p[0]), zs = ring.map(p => p[1]);
    const minX = Math.min(...xs) - .8, minZ = Math.min(...zs) - .8;
    const maxX = Math.max(...xs) + .8, maxZ = Math.max(...zs) + .8, step = .10;
    const toCell = ([x, z]) => [Math.round((x - minX) / step), Math.round((z - minZ) / step)];
    const toPoint = ([x, z]) => [minX + x * step, minZ + z * step];
    const start = toCell(entry), queue = [start], visited = new Set([start.join(',')]);
    assert(world.collision.clear(...toPoint(start), .235, false), '更衣室原入口受阻：' + id);
    for (let i = 0; i < queue.length; i++) {
      const [a, b] = queue[i];
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const next = [a + dx, b + dz], key = next.join(','), [x, z] = toPoint(next);
        if (visited.has(key) || x < minX || z < minZ || x > maxX || z > maxZ
          || !world.collision.clear(x, z, .235, false)) continue;
        visited.add(key); queue.push(next);
      }
    }
    const points = queue.map(toPoint).filter(p => inPolygon(room, ...p));
    for (const cabinet of cabinets) {
      const normal = cabinet.getWorldDirection(new THREE.Vector3());
      const count = cabinet.userData.lockerBank.compartments;
      for (const x of [-count * .42 * .4, 0, count * .42 * .4]) {
        const back = cabinet.localToWorld(new THREE.Vector3(x, .60, -.252));
        const hit = new THREE.Raycaster(back, normal.clone().negate(), 0, .10).intersectObject(world.group, true)[0];
        assert(hit && hit.distance > .005 && hit.distance < .08, '柜背未贴原墙面：' + cabinet.name);
        result.wallRays++;
      }
      for (let i = 0; i < count; i++) {
        const front = cabinet.localToWorld(new THREE.Vector3((i - (count - 1) / 2) * .42, .8, .25));
        assert(inPolygon(room, front.x + normal.x * .65, front.z + normal.z * .65), '柜门朝墙或室外：' + cabinet.name);
        assert(points.some(([x, z]) => {
          const dx = x - front.x, dz = z - front.z, distance = dx * normal.x + dz * normal.z;
          return distance >= .25 && distance <= .85 && Math.abs(dx * normal.z - dz * normal.x) < .21;
        }), '入口无法到达柜门前：' + cabinet.name + ' / ' + i);
        result.reachableDoors++;
      }
      cabinet.traverse(mesh => {
        if (!mesh.isMesh) return;
        const position = mesh.geometry.attributes.position;
        for (let i = 0; i < position.count; i++) {
          const point = mesh.localToWorld(new THREE.Vector3().fromBufferAttribute(position, i));
          assert(inPolygon(room, point.x, point.z), '更衣柜越过原图房间边界：' + cabinet.name);
        }
      });
      result.banks++; result.compartments += count;
    }
    result.rooms++;
  }
  return result;
}

export function checkChangingBathrooms(h, THREE, layouts, tiles) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const world = h.built[1], doors = [], panels = [], basins = [];
  let corner;
  world.group.updateMatrixWorld(true);
  world.group.traverse(object => {
    if (object.userData.changingBathroom?.role === '隔间门（敞开）') doors.push(object);
    if (object.userData.changingBathroom?.role === '厕位隔板') panels.push(object);
    if (object.userData.bathroomFinish?.name === '女更衣室卫生间/淋浴间') corner = object;
    if (object.userData.fixtureMount === 'wall' && Math.abs(object.position.x - 50.680) < .01) basins.push(object);
  });
  const result = { doorPosts: 0, fixedHingeRays: 0, openEntries: 0, cornerRays: 0, floorRays: 0, sillRays: 0 };
  assert(doors.length === 9 && corner && basins.length === 2, '更衣室隔间或女更衣室洗手区缺少设备');
  for (const door of doors) {
    for (const y of [.009, .082, .45, 1.55]) {
      const face = door.localToWorld(new THREE.Vector3(0, y, 0));
      const front = door.localToWorld(new THREE.Vector3(0, y, .06));
      const hit = new THREE.Raycaster(front, face.sub(front).normalize(), 0, .06).intersectObject(door, true)[0];
      assert(hit, '隔间门立柱未从地面接到铰链：' + door.name);
    }
    result.doorPosts++;
    for (const y of [.39, 1.62]) {
      const start = door.localToWorld(new THREE.Vector3(-.025, y, .06));
      const end = door.localToWorld(new THREE.Vector3(-.025, y, 0));
      assert(new THREE.Raycaster(start, end.sub(start).normalize(), 0, .06).intersectObjects(panels, true).length,
        '合页立柱旁没有固定前板：' + door.name);
      result.fixedHingeRays++;
    }
  }
  for (const room of layouts) for (const [[a, b], [c, d], angle] of room.entries) {
    const x = (a + c) / 2, z = (b + d) / 2, width = Math.hypot(c - a, d - b);
    // Test both sides of the door, and the deeper approach from the aisle.
    // Several squat pans start just beyond the inside end of this passage.
    for (const distance of [-.10, 0, .10, .25 * Math.sign(angle)]) {
      assert(world.collision.clear(x + (b - d) / width * distance, z + (c - a) / width * distance, .235, false),
        '落地立柱或敞开的隔间门侵占通行口：' + [x, z]);
    }
    result.openEntries++;
  }
  for (const [x, z, nx, nz] of [[50.448, 22.389, 1, 0], [50.448, 22.367, 1, 0],
    [50.445, 22.392, 0, 1], [50.423, 22.392, 0, 1], [48.980, 22.401, 1, 0],
    [52.650, 22.435, -1, 0], [52.680, 23.190, 0, 1]]) {
    for (const y of [.012, .60, 1.4, 2.35]) {
      const start = new THREE.Vector3(x + nx * .08, world.floor.y + y, z + nz * .08);
      const hit = new THREE.Raycaster(start, new THREE.Vector3(-nx, 0, -nz), 0, .10).intersectObject(corner, true)[0];
      assert(hit?.object.material === tiles && Math.abs(hit.distance - .075) < .002,
        '女更衣室墙砖没有贴合原墙转角：' + [x, z, y]);
      result.cornerRays++;
    }
  }
  for (const basin of basins) {
    const start = new THREE.Vector3(50.42, world.floor.y + 1.245, basin.position.z);
    const back = new THREE.Raycaster(start, new THREE.Vector3(1, 0, 0), 0, .05).intersectObject(world.group, true)[0];
    assert(back && Math.abs(back.point.x - 50.453) < .002, '女更衣室圆形洗手池背板未接完成面');
  }
  for (const [x, z] of [[49.003, 22.41], [49.75, 23.575], [50.179, 23.42], [52.63, 22.40],
    [52.015, 24.765], [53.25, 21.793], [54.43, 19.855], [55.46, 19.393], [55.66, 19.264]]) {
    const hit = new THREE.Raycaster(new THREE.Vector3(x, world.floor.y + .012, z), new THREE.Vector3(0, -1, 0), 0, .02)
      .intersectObject(world.group, true)[0];
    assert(hit?.object.material.map === tiles.map && Math.abs(hit.point.y - world.floor.y - .003) < .001,
      '墙脚或隔板底下露出基层：' + [x, z]);
    result.floorRays++;
  }
  for (const x of [49.85, 50.44, 51.63, 52.15]) for (const z of [24.798, 24.83, 24.856]) {
    const hit = new THREE.Raycaster(new THREE.Vector3(x, world.floor.y + .93, z), new THREE.Vector3(0, -1, 0), 0, .10)
      .intersectObject(world.group, true)[0];
    assert(hit?.object.material === tiles && Math.abs(hit.point.y - world.floor.y - .864) < .001,
      '女更衣室窗台未贴到窗框：' + [x, z]);
    result.sillRays++;
  }
  return result;
}

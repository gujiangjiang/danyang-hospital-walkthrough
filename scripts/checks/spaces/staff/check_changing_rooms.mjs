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

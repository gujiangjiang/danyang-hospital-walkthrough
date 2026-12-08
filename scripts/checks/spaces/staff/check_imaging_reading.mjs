export function checkImagingReading(h, THREE, layouts, inPolygon, currentRoom) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const result = { rooms: 0, desks: 0, chairs: 0, beds: 0, cabinets: 0, geometryVertices: 0, accessSamples: 0 };
  for (const layout of layouts) {
    const b = h.built[layout.floor - 1], root = b.group;
    root.updateMatrixWorld(true);
    const room = b.floor.districts.find(p => p.imagingReading === layout.id);
    assert(room?.poly && inPolygon(room.poly, ...layout.anchor), '影像值班房缺失：' + layout.id);
    const items = [];
    root.traverse(p => { if (p.userData.imagingReading?.id === layout.id) items.push(p); });
    const role = name => items.filter(p => p.userData.imagingReading.role === name);
    const desks = role('阅片工位'), chairs = role('工位椅'), beds = role('值班床'), cabinets = role('衣物柜');
    assert(desks.length === layout.desks.length && chairs.length === desks.length && beds.length === 2 && cabinets.length === 1,
      '影像房工位、双床或衣柜缺失：' + layout.id);
    const inverse = root.matrixWorld.clone().invert();
    for (const item of items) item.traverse(mesh => {
      if (!mesh.isMesh) return;
      const matrix = new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld), pos = mesh.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const p = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(matrix);
        assert(inPolygon(room.poly, p.x, p.z), '影像房完整几何越界：' + item.name + ' / ' + [p.x, p.z]);
        result.geometryVertices++;
      }
    });
    for (const [i, bed] of beds.entries()) {
      const [x, z, degrees] = layout.beds[i];
      assert(Math.hypot(bed.position.x - x, bed.position.z - z) < .001 && Math.abs(bed.rotation.y - degrees * Math.PI / 180) < .001
        && bed.userData.staffBed?.domestic, '值班床偏离原图或被替换为病床');
    }
    for (const desk of desks) assert(desk.children.filter(p => p.userData.desktopComputer).length === 1, '阅片工位电脑缺失');
    const step = .10, [startX, startZ] = layout.entry, queue = [[0, 0]], visited = new Set(['0,0']);
    assert(b.collision.clear(startX, startZ, .235, false), '影像值班入口受阻');
    for (let at = 0; at < queue.length; at++) {
      const [ix, iz] = queue[at]; result.accessSamples++;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = ix + dx, nz = iz + dz, key = nx + ',' + nz, x = startX + nx * step, z = startZ + nz * step;
        if (visited.has(key) || !inPolygon(room.poly, x, z) || !b.collision.clear(x, z, .235, false)
          || !b.collision.clear(x - dx * step / 2, z - dz * step / 2, .235, false)) continue;
        visited.add(key); queue.push([nx, nz]);
      }
    }
    const unreachable = layout.access.filter(target => !queue.some(([ix, iz]) =>
      Math.hypot(startX + ix * step - target[0], startZ + iz * step - target[1]) < .16));
    assert(!unreachable.length, '影像房操作通路受阻：' + layout.id + ' / ' + JSON.stringify(unreachable));
    assert(currentRoom(b.floor, ...layout.anchor).name === layout.name, '影像房定位串房');
    const view = b.floor.views.find(v => v.name === layout.name);
    assert(view && b.collision.clear(view.x, view.z, .235, false), '影像房地图观察点受阻');
    result.rooms++; result.desks += desks.length; result.chairs += chairs.length; result.beds += beds.length; result.cabinets++;
  }
  return result;
}

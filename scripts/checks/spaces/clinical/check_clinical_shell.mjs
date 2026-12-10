// Inspect the installed thick walls, smooth junctions and distributed insets.
// Rays intersect the complete scene, including masonry behind the cabinets.
export function checkClinicalShell(h, THREE) {
  const assert = (ok, text) => { if (!ok) throw new Error(text); };
  const b = h.built[1], result = { rooms: 0, wallSections: 0, cornerRays: 0, coveRays: 0,
    insets: 0, insetVertices: 0, portableVertices: 0, heightAwarePedals: 0, windowBaseRays: 0 };
  h.scene.updateMatrixWorld(true);
  const ray = (point, normal, reach = .05) => new THREE.Raycaster(point.clone().addScaledVector(normal, reach),
    normal.clone().negate(), 0, reach + .012).intersectObject(b.group, true).find(hit => !hit.object.material.transparent);
  const verify = (point, normal, label) => {
    const hit = ray(point, normal);
    assert(hit && hit.point.distanceTo(point) < .003, label + '存在裂缝、假弧面或错位：' + point.toArray().map(n => n.toFixed(4)).join(','));
    const surfaceNormal = (hit.normal ?? hit.face.normal).clone().transformDirection(hit.object.matrixWorld);
    assert(surfaceNormal.dot(normal) > .97, label + '法线不连续或朝向错误');
    return hit;
  };
  const inside = (room, x, z) => {
    const [left, top, right, bottom] = room.bounds;
    if (x < left - .001 || x > right + .001 || z < top - .001 || z > bottom + .001) return false;
    if (x > left + room.radius && x < right - room.radius || z > top + room.radius && z < bottom - room.radius) return true;
    let hit = false; const ring = room.inner[0];
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i], p = ring[j];
      if ((a[1] > z) !== (p[1] > z) && x < (p[0] - a[0]) * (z - a[1]) / (p[1] - a[1]) + a[0]) hit = !hit;
    }
    return hit;
  };
  const fixtures = [], portable = [];
  b.group.traverse(o => {
    if (o.userData.clinicalInset) fixtures.push(o);
    const kind = o.userData.operatingEquipment ?? o.userData.dsaEquipment;
    if (kind && !o.userData.clinicalInset && !/三面墙|控制室/.test(kind)) portable.push(o);
  });
  assert(fixtures.length === 13, '须有13处实际厚墙内嵌家具，包含双区保温和下柜');
  for (const room of b.floor.clinicalRooms ?? []) {
    const [left, top, right, bottom] = room.bounds, radius = room.radius;
    const corners = [[left + radius, top + radius, Math.PI], [right - radius, top + radius, -Math.PI / 2],
      [right - radius, bottom - radius, 0], [left + radius, bottom - radius, Math.PI / 2]];
    const faces = [];
    for (const [cx, cz, start] of corners) for (let j = 1; j < 8; j++) {
      const angle = start + j * Math.PI / 16, nx = -Math.cos(angle), nz = -Math.sin(angle);
      const point = new THREE.Vector3(cx - radius * nx, b.floor.y + b.floor.ceiling - .40, cz - radius * nz);
      verify(point, new THREE.Vector3(nx, 0, nz), room.name + '原图墙角'); result.cornerRays++;
      if (j === 4) faces.push({ x: point.x, z: point.z, nx, nz });
    }
    faces.push({ x: (left + right) / 2, z: top, nx: 0, nz: 1 },
      { x: right, z: (top + bottom) / 2, nx: -1, nz: 0 },
      { x: (left + right) / 2, z: bottom, nx: 0, nz: -1 },
      { x: left, z: (top + bottom) / 2, nx: 1, nz: 0 });
    for (const section of room.wallSamples) {
      const from = new THREE.Vector3(section.a[0], b.floor.y + 2.70, section.a[1]);
      const to = new THREE.Vector3(section.b[0], b.floor.y + 2.70, section.b[1]);
      const direction = to.clone().sub(from).normalize(), length = to.distanceTo(from);
      const a = new THREE.Raycaster(from, direction, 0, length).intersectObject(b.group, true).find(hit => !hit.object.material.transparent);
      const z = new THREE.Raycaster(to, direction.clone().negate(), 0, length).intersectObject(b.group, true).find(hit => !hit.object.material.transparent);
      assert(a && z && Math.abs(a.point.distanceTo(z.point) - section.thickness) < .004,
        room.name + section.wall + '实际渲染墙厚与CAD不符'); result.wallSections++;
    }
    for (const face of faces) for (const kind of ['ceiling', 'floor']) {
      const inDoor = kind === 'floor' && room.openings.some(o => {
        if (o.kind !== 'door') return false;
        const dx = o.b[0] - o.a[0], dz = o.b[1] - o.a[1], length = Math.hypot(dx, dz);
        const x = face.x - o.a[0], z = face.z - o.a[1], along = (x * dx + z * dz) / length;
        return along > -.022 && along < length + .022 && Math.abs(-x * dz + z * dx) / length < .66;
      });
      if (inDoor) continue;
      const r = kind === 'ceiling' ? room.ceilingCove : room.floorCove;
      for (const angle of [0, Math.PI / 8, Math.PI / 4, 3 * Math.PI / 8, Math.PI / 2]) {
        const offset = r * (1 - Math.cos(angle));
        const y = kind === 'ceiling' ? b.floor.ceiling - r + r * Math.sin(angle) : .003 + r - r * Math.sin(angle);
        const point = new THREE.Vector3(face.x + face.nx * offset, b.floor.y + y, face.z + face.nz * offset);
        const normal = new THREE.Vector3(face.nx * Math.cos(angle), (kind === 'ceiling' ? -1 : 1) * Math.sin(angle), face.nz * Math.cos(angle));
        verify(point, normal, room.name + (kind === 'ceiling' ? '墙顶圆弧' : '墙地圆弧')); result.coveRays++;
      }
    }
    const entries = fixtures.filter(o => o.userData.clinicalInset.room === room.id);
    // The cove itself can be correct while a separately assembled window
    // base exposes its ordinary grey skirting immediately above the curve.
    const wallFaces = { north: [1, top, 0, 1], east: [0, right, -1, 0],
      south: [1, bottom, 0, -1], west: [0, left, 1, 0] };
    for (const opening of room.openings.filter(o => o.kind === 'window')) {
      const [axis, coordinate, nx, nz] = wallFaces[opening.wall];
      for (const t of [.15, .5, .85]) for (const y of [room.floorCove + .012, .104, .13, .30, .60]) {
        const p = opening.a.map((v, i) => v + (opening.b[i] - v) * t);
        p[axis] = coordinate;
        const hit = verify(new THREE.Vector3(p[0], b.floor.y + y, p[1]), new THREE.Vector3(nx, 0, nz), room.name + '观察窗下洁净墙');
        assert(hit.object.material.color.getHex() === 0xe8f0ed, room.name + '观察窗下不得露出普通踢脚或墙裙');
        result.windowBaseRays++;
      }
    }
    assert(new Set(entries.map(o => o.userData.clinicalInset.wall)).size === 3, room.name + '内嵌家具须分散三面墙');
    result.rooms++;
  }
  for (const object of fixtures) {
    const spec = object.userData.clinicalInset;
    object.traverse(mesh => {
      if (!mesh.isMesh) return;
      const position = mesh.geometry.attributes.position;
      for (let i = 0; i < position.count; i++) {
        const point = object.worldToLocal(mesh.localToWorld(new THREE.Vector3().fromBufferAttribute(position, i)));
        assert(point.z >= -spec.depth - .015 && point.z <= .08 && Math.abs(point.x) <= spec.width / 2 + .015,
          '内嵌家具越过真实厚墙深度或在室内另砌厚墙：' + spec.id); result.insetVertices++;
      }
    });
    result.insets++;
  }
  for (const object of portable) {
    const room = b.floor.clinicalRooms.find(room => room.id === (object.userData.operatingEquipment ? 'or' : 'dsa'));
    object.traverse(mesh => {
      if (!mesh.isMesh) return;
      const position = mesh.geometry.attributes.position;
      for (let i = 0; i < position.count; i++) {
        const p = mesh.localToWorld(new THREE.Vector3().fromBufferAttribute(position, i));
        if (p.y < b.floor.y + .025 || p.y > b.floor.y + 1.8) continue;
        assert(inside(room, p.x, p.z), '设备侵入恢复后的CAD加厚墙或圆角：' + object.name + ' / ' + p.x + ',' + p.z);
        result.portableVertices++;
      }
    });
  }
  for (const control of b.doorControls) {
    const nx = Math.sin(control.root.rotation.y), nz = Math.cos(control.root.rotation.y);
    const p = { x: control.root.position.x + nx * .36, z: control.root.position.z + nz * .36 };
    assert(control.canReach(p), '真实脚踏高度的视线不能被低矮墙地圆弧挡住'); result.heightAwarePedals++;
  }
  return result;
}

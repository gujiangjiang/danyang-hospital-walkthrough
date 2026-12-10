export async function checkTransportComponents(h, T) {
  const assert = (ok, message) => { if (!ok) throw Error(message); };
  const result = { components: 0, indexes: 0, maps: 0, hydrants: 0, boardRays: 0,
    interiorDoors: 0, interiorSteps: 0, patientExits: 0, sharedMeshes: 0 };
  const { floorIndexLayouts } = await import('/src/spaces/wayfinding/floor-index-layouts.js');
  const { checkFireCabinets } = await import('/scripts/checks/wayfinding/check_fire_cabinets.mjs');
  const shells = new Map(), geometries = new Set(), duplicated = new Map();
  for (const world of h.frames) {
    const floor = world.floor.id;
    await h.go(floor, 40.7, 11.3, 40.7, 8.13);
    const boards = [], maps = [], cabinets = [], components = [];
    world.group.traverse(object => {
      if (object.userData.floorIndex) boards.push(object);
      if (object.userData.currentLocation) maps.push(object);
      if (object.userData.fireSafety) cabinets.push(object);
      if (object.userData.transportArea) components.push(object);
    });
    assert(boards.length === (floor === 4 ? 6 : floor === 16 ? 4 : 5), `${floor}F 共用索引数量错误`);
    assert(maps.length === world.floor.stairs.length && cabinets.length === 2, `${floor}F 楼梯地图或消火栓缺失`);
    for (const spec of floorIndexLayouts(world.floor)) {
      const board = boards.find(board => board.userData.floorIndex.id === spec.id);
      const data = board?.userData.floorIndex;
      assert(data && data.rows.filter(row => row.active).length === 1
        && data.rows.find(row => row.active).floors[0] === floor, `${floor}F 索引高亮沿用了3F`);
      assert(data.serves.every(id => world.floor.lifts.some(lift => lift.id === id)
        || world.floor.stairs.some(stair => stair.id === id)), `${floor}F 索引包含不存在的交通设施`);
    }
    h.scene.updateMatrixWorld(true);
    const hydrants = world.floor.access.areas.flatMap(area => area.hydrants)
      .map(item => ({ ...item, id: item.id.replace('F3-', `F${floor}-`) }));
    assert(checkFireCabinets(world, T, hydrants).length === 2, `${floor}F 消火栓墙槽、文字与柜内器材不可见`);
    for (const board of [...boards, ...maps]) {
      const data = board.userData.floorIndex || board.userData.currentLocation;
      const normal = board.getWorldDirection(new T.Vector3());
      const face = board.children.find(object => object.geometry?.type === 'PlaneGeometry');
      for (const u of [-.45, 0, .45]) for (const v of [-.45, 0, .45]) {
        const point = board.localToWorld(new T.Vector3(u * data.width, v * data.height, .013));
        const hit = new T.Raycaster(point.clone().addScaledVector(normal, .65), normal.clone().negate(), 0, .70)
          .intersectObject(world.group, true)[0];
        assert(hit?.object === face, `${floor}F ${board.name}牌面遮挡`);
        const backing = new T.Raycaster(point.clone().addScaledVector(normal, -.026), normal.clone().negate(), 0, .05)
          .intersectObject(world.group, true).find(hit => !hit.object.material.transparent);
        assert(backing, `${floor}F ${board.name}未贴实墙`);
        result.boardRays += 2;
      }
    }
    const exits = world.floor.doors.filter(door => door.area === 'inpatient' && door.locked);
    assert(exits.length === 4 && exits.filter(door => Math.abs(door.a[1] - 8.13) < .002).length === 2
      && exits.filter(door => Math.abs(door.a[1] - 14.37) < .002).length === 2, `${floor}F 住院梯厅南北门不符建筑16`);
    result.patientExits += exits.length;
    for (const item of world.floor.doors.filter(door => door.internal)) {
      const edge = (await import('/src/scene/spatial/polygons.js')).span(item.a, item.b);
      const door = world.doors.find(door => Math.hypot(door.x - edge.x, door.z - edge.z) < .01);
      assert(door, `${floor}F 缺少交通区内部活动门`);
      for (const mode of ['auto', 'manual']) {
        const p = h.player.position, n = item.normal;
        p.set(edge.x + n[0] * .70, world.floor.y, edge.z + n[1] * .70);
        if (mode === 'manual') door.activate();
        door.update(.5, p, mode);
        assert(door.open > .95, `${floor}F 内部门${mode}模式不能打开`);
        h.player.yaw = Math.atan2(n[0], n[1]); h.player.keys.add('KeyW'); h.player.keyDeadline = Infinity;
        for (let i = 0; i < 56; i++) {
          h.player.speed = 1.72;
          h.player.update(.025 / 1.72, h.staircases.navigation(world, p), false);
          result.interiorSteps++;
        }
        h.player.resetInput();
        assert(Math.hypot(p.x - (edge.x - n[0] * .70), p.z - (edge.z - n[1] * .70)) < .01,
          `${floor}F 内部门通行受阻 ${item.id} ${p.toArray()}`);
        door.hold = 0; door.update(1, null, 'manual');
      }
      result.interiorDoors++;
    }
    for (const component of components) {
      const id = component.userData.transportArea.id, meshes = [];
      component.traverse(object => { if (object.isMesh) meshes.push(object); });
      // First and last storeys only include their real arriving/departing trim.
      // Intermediate storeys still share the same complete stairwell shell.
      const stair = world.floor.stairs.some(stair => stair.id === id);
      const key = stair && (floor === 0 || floor === 16) ? `${id}:${floor}` : id;
      const previous = shells.get(key);
      if (previous) {
        assert(previous.length === meshes.length && meshes.every((mesh, i) => mesh.geometry === previous[i].geometry),
          `${floor}F ${id}重新生成了同一套几何`);
        result.sharedMeshes += meshes.length;
      } else shells.set(key, meshes);
      for (const mesh of meshes) {
        geometries.add(mesh.geometry);
      }
      for (const geometry of new Set(meshes.map(mesh => mesh.geometry)))
        duplicated.set(geometry, (duplicated.get(geometry) || 0) + 1);
    }
    result.components += components.length; result.indexes += boards.length; result.maps += maps.length; result.hydrants += cabinets.length;
  }
  const bytes = geometry => [...Object.values(geometry.attributes), geometry.index].filter(Boolean)
    .reduce((sum, attribute) => sum + attribute.array.byteLength, 0);
  result.uniqueGeometryBytes = [...geometries].reduce((sum, geometry) => sum + bytes(geometry), 0);
  result.independentCopyBytes = [...duplicated].reduce((sum, [geometry, count]) => sum + bytes(geometry) * count, 0);
  assert(result.components === 70 && result.indexes === 70 && result.maps === 29 && result.hydrants === 28
    && result.interiorDoors === 29 && result.patientExits === 56 && result.sharedMeshes > 100, '共用交通区覆盖不足');
  assert(result.uniqueGeometryBytes < result.independentCopyBytes * .3, '共用组件未降低重复几何占用');
  result.doorSurfaces = await checkTransportDoorSurfaces(h, T);
  return result;
}

export async function checkTransportDoorSurfaces(h, T) {
  const { MAT } = await import('/src/render/materials/palette.js');
  const { span } = await import('/src/scene/spatial/polygons.js');
  const { doorLeafHeight } = await import('/src/building/openings/door-specs.js');
  const assert = (ok, message) => { if (!ok) throw Error(message); };
  const result = { doors: 0, floorJoints: 0, roofCaps: 0, rays: 0 };
  h.scene.updateMatrixWorld(true);
  for (const world of h.frames) {
    const doors = new Map();
    world.group.traverse(object => {
      if (object.userData.transportDoor) doors.set(object.userData.transportDoor.id, object);
    });
    for (const item of world.floor.doors) {
      const door = doors.get(item.id), wall = [];
      assert(door, `${world.floor.id}F 缺少交通门 ${item.id}`);
      door.traverse(object => { if (object.isMesh && object.material === MAT.wall) wall.push(object); });
      const edge = span(item.a, item.b), y = world.floor.y;
      const roof = world.floor.id === 16 || world.floor.id === 4 && item.area === 'LT3';
      const top = y + (roof ? 4.21 : 4.5), low = y + doorLeafHeight(item, edge.length);
      const cast = (origin, direction, far) => {
        result.rays++;
        return new T.Raycaster(origin, direction, 0, far).intersectObjects(wall, false)[0];
      };
      for (const along of [-.4, 0, .4]) {
        const x = edge.x + edge.dx * edge.length * along, z = edge.z + edge.dz * edge.length * along;
        const cap = cast(new T.Vector3(x, top + .04, z), new T.Vector3(0, -1, 0), .08);
        assert(roof ? cap && Math.abs(cap.point.y - top) < .001 : !cap,
          `${world.floor.id}F ${item.id} ${roof ? '屋面门头缺少封顶' : '门头顶面与上一层地面重合'}`);
        const soffit = cast(new T.Vector3(x, low + .001, z), new T.Vector3(0, 1, 0), .08);
        assert(soffit && soffit.face.normal.y < -.99, `${world.floor.id}F ${item.id} 门头底面缺失`);
        for (const side of [-1, 1]) {
          const normal = new T.Vector3(-edge.dz * side, 0, edge.dx * side);
          const face = cast(new T.Vector3(x, y + 3, z).addScaledVector(normal, .5), normal.clone().negate(), .6);
          assert(face && Math.abs(face.point.y - y - 3) < .001, `${world.floor.id}F ${item.id} 门头侧面缺失`);
        }
      }
      result.doors++;
      if (roof) result.roofCaps++; else result.floorJoints++;
    }
  }
  assert(result.doors === 126 && result.roofCaps > 0 && result.floorJoints > 0, '交通门头收口覆盖不足');
  return result;
}

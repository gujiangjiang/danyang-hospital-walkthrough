export function checkRestroomSigns(h, THREE, RESTROOMS, restroomAtDoor) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const result = { entries: 0, headers: 0, badges: 0, readableFaces: 0, womenPublicEntries: 0,
    outerVisionWindows: 0, solidInnerDoors: 0, unsignedInnerDoors: 0 };
  for (const world of h.built) {
    world.group.updateMatrixWorld(true);
    const signs = [];
    world.group.traverse(o => { if (o.userData.sign) signs.push(o); });
    for (const room of RESTROOMS[world.floor.id]) for (const [x, z] of room.entries) {
      const source = world.floor.doors.find(d => Math.hypot((d.a[0] + d.b[0]) / 2 - x,
        (d.a[1] + d.b[1]) / 2 - z) < .035);
      assert(source && restroomAtDoor(world.floor.id, source) === room, '卫生间原门洞关联丢失：' + room.id);
      const nodes = [];
      world.group.traverse(o => {
        if (o.isGroup && o.name.endsWith(' 门') && Math.hypot(o.position.x - x, o.position.z - z) < .035) nodes.push(o);
      });
      assert(nodes.length === 1, '卫生间实际门模型缺失：' + room.id);
      const panes = [];
      nodes[0].traverse(o => { if (o.userData.doorGlass) panes.push(o); });
      const internal = room.innerEntries?.some(([a, b]) => Math.hypot(a - x, b - z) < .035);
      if (internal) {
        assert(panes.length === 0, '卫生间内门不能带玻璃：' + room.id); result.solidInnerDoors++;
      } else {
        assert(panes.length === 1 && panes[0].userData.doorGlass === 'vision'
          && Math.abs(panes[0].geometry.parameters.width * panes[0].scale.x - .16) < .001
          && Math.abs(panes[0].geometry.parameters.height * panes[0].scale.y - .54) < .001, '卫生间外门观察窗样式不一致：' + room.id);
        if (['accessible', 'common'].includes(room.type))
          assert(panes[0].name === '磨砂观察窗', '直接入厕的外门观察窗须使用磨砂玻璃：' + room.id);
        result.outerVisionWindows++;
      }
      assert(!signs.some(o => o.name === `${room.id} · 入口标识`), '卫生间门扇不应重复贴牌：' + room.id);
      if (internal) {
        assert(!signs.some(o => {
          const at = o.userData.roomWallPlaque?.at || o.userData.roomHeaderPlaque?.at;
          return at?.every((v, i) => Math.abs(v - [x, z][i]) < .035);
        }), '卫生间内部厕门不应再装房间门牌：' + room.id);
        result.unsignedInnerDoors++; result.entries++; continue;
      }
      for (const [kind, name] of [['headers', room.name]]) {
        const mounted = signs.filter(o => o.name === `${room.id} · ${name}`
          && Math.hypot(o.getWorldPosition(new THREE.Vector3()).x - x,
            o.getWorldPosition(new THREE.Vector3()).z - z) < 1.85
          && (o.userData.roomWallPlaque?.at || o.userData.roomHeaderPlaque?.at || [x, z])
            .every((value, i) => Math.abs(value - [x, z][i]) < .035));
        assert(mounted.length === 1, '卫生间入口缺少或重复标牌：' + room.id + ' / ' + kind);
        const plate = mounted[0], normal = plate.getWorldDirection(new THREE.Vector3());
        assert((x - room.anchor[0]) * normal.x + (z - room.anchor[1]) * normal.z > 0,
          '卫生间标牌朝向室内：' + room.id + ' / ' + kind);
        assert(JSON.stringify(plate.userData.sign.icons) === JSON.stringify(room.icons)
          && plate.userData.sign.title === room.name, '卫生间牌面文字或图标错误：' + room.id);
        const at = plate.localToWorld(new THREE.Vector3(.07, .01, .022));
        const hit = new THREE.Raycaster(at.clone().addScaledVector(normal, .65), normal.clone().negate(), 0, .66)
          .intersectObject(world.group, true)[0];
        const image = hit?.object.material.map?.image;
        assert(image?.getContext && Math.abs(hit.distance - .65) < .004,
          '卫生间标牌入口侧被遮挡或缺少实际印刷面：' + room.id + ' / ' + kind);
        result[kind]++; result.readableFaces++;
      }
      if (room.type === 'women' && world.floor.id > 1 && x > 5.9) result.womenPublicEntries++;
      result.entries++;
    }
  }
  assert(result.entries === 17 && result.headers === 11 && result.unsignedInnerDoors === 6 && result.badges === 0
    && result.womenPublicEntries === 2 && result.outerVisionWindows === 11 && result.solidInnerDoors === 6,
  '卫生间入口标识或门型覆盖变化');
  return result;
}

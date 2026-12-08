export function checkRestroomSigns(h, THREE, RESTROOMS, restroomAtDoor) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const result = { entries: 0, headers: 0, badges: 0, readableFaces: 0, womenPublicEntries: 0 };
  for (const world of h.built) {
    world.group.updateMatrixWorld(true);
    const signs = [];
    world.group.traverse(o => { if (o.userData.sign) signs.push(o); });
    for (const room of RESTROOMS[world.floor.id]) for (const [x, z] of room.entries) {
      const source = world.floor.doors.find(d => Math.hypot((d.a[0] + d.b[0]) / 2 - x,
        (d.a[1] + d.b[1]) / 2 - z) < .035);
      assert(source && restroomAtDoor(world.floor.id, source) === room, '卫生间原门洞关联丢失：' + room.id);
      assert(!signs.some(o => o.name === `${room.id} · 入口标识`), '卫生间门扇不应重复贴牌：' + room.id);
      for (const [kind, name] of [['headers', room.name]]) {
        const mounted = signs.filter(o => o.name === `${room.id} · ${name}`
          && Math.hypot(o.getWorldPosition(new THREE.Vector3()).x - x,
            o.getWorldPosition(new THREE.Vector3()).z - z) < .65);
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
  assert(result.entries === 17 && result.headers === 17 && result.badges === 0
    && result.womenPublicEntries === 2, '卫生间入口标识覆盖变化');
  return result;
}

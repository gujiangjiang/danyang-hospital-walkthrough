export function checkServiceRooms(h, THREE, layouts, inPolygon) {
  const assert = (ok, text) => { if (!ok) throw new Error(text); };
  const result = { rooms: 0, units: 0, geometryVertices: 0, lowCollisionVertices: 0, routeSamples: 0, types: {} };
  for (const layout of layouts) {
    const world = h.built[layout.floor - 1], root = world.group;
    root.updateMatrixWorld(true);
    const inverse = root.matrixWorld.clone().invert();
    const room = world.floor.districts.find(r => r.poly && inPolygon(r.poly, ...layout.anchor));
    const audit = [];
    root.traverse(o => { if (o.userData.serviceRooms) audit.push(...o.userData.serviceRooms); });
    assert(room && audit.find(a => a.id === layout.id)?.missing.length === 0, '功能房间家具未完整安装：' + layout.id);
    const items = [];
    root.traverse(o => { if (o.userData.serviceRoom?.id === layout.id) items.push(o); });
    assert(items.length === layout.units.length, '功能房间家具数量异常：' + layout.id);
    for (const [index, unit] of layout.units.entries()) {
      const item = items.find(o => o.userData.serviceRoom.index === index);
      assert(item?.userData.serviceRoom.type === unit.type, '功能房间家具类型不符：' + layout.id);
      assert(Math.hypot(item.position.x - unit.at[0], item.position.z - unit.at[1]) < .001
        && Math.abs(item.rotation.y - unit.yaw * Math.PI / 180) < .001, '功能家具偏离复核位置：' + item.name);
      item.traverse(mesh => {
        if (!mesh.isMesh) return;
        const vertices = mesh.geometry.attributes.position;
        const matrix = new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld);
        for (let i = 0; i < vertices.count; i++) {
          const p = new THREE.Vector3().fromBufferAttribute(vertices, i).applyMatrix4(matrix);
          assert(inPolygon(room.poly, p.x, p.z), '功能家具越过原房间：' + item.name + ' / ' + [p.x, p.z]);
          if (layout.northClear !== undefined) assert(p.z >= layout.northClear,
            '配餐家具不得占用北侧避难区域：' + item.name);
          result.geometryVertices++;
          if (p.y >= .08 && p.y < 1.80) {
            assert(!world.collision.clear(p.x, p.z, .012, false), '功能家具低位外伸缺少碰撞：' + item.name);
            result.lowCollisionVertices++;
          }
        }
      });
      const parts = type => { const found = []; item.traverse(o => { if (o.userData.supportPart === type) found.push(o); }); return found; };
      if (unit.type === 'hotWater') {
        assert(parts('waterTap').length === 2 && parts('dripTray').length === 1
          && item.getObjectByName('饮水器温度示意屏'), '饮水器须有两龙头、沥水盘及温度示意屏');
      }
      if (unit.type === 'cupCabinet') assert(parts('cup').length === 4 && parts('tissueBox').length === 1, '水杯台备品不完整');
      if (unit.type === 'ceilingRails') {
        assert(parts('dryingRail').length === 2 && parts('hanger').length === 8 && parts('ceilingFixing').length === 4,
          '吊装晾衣架须有双杆、真实衣架及四处顶面连接');
        const box = new THREE.Box3().setFromObject(item).applyMatrix4(inverse);
        assert(box.min.y > 2.0 && box.max.y <= world.floor.ceiling + .002, '吊装晾衣架须留出头部净高并接至吊顶');
      }
      if (unit.type === 'dryingRack') assert(parts('rackRail').length === 3 && parts('hanger').length === 3
        && parts('dryingTowel').length === 2, '落地晾晒架横杆、挂钩衣架或毛巾缺失');
      if (unit.type === 'washTrough') assert(parts('utilityBasin').length === 2 && parts('utilityTap').length === 2,
        '污洗间须有两件真实深池及独立龙头');
      if (unit.type === 'pantryCounter') assert(parts('microwave').length === 1 && parts('kettle').length === 1,
        '配餐操作台须有微波炉及热水壶');
      if (unit.type === 'pantrySink') assert(parts('pantryBasin').length === 1 && parts('pantryTap').length === 1,
        '配餐间单槽池或龙头缺失');
      if (unit.type === 'mealCart') assert(parts('coveredMealTray').length === 2 && item.userData.mealCart.casters === 4,
        '配餐周转车应有带罩餐盘及四只脚轮');
      if (unit.type === 'linenCabinet') assert(parts('linenDoor').length === 2 && parts('foldedLinen').length === 6,
        '被服柜须有封闭柜门及分类叠放被服');
      if (unit.type === 'cleanLinenCart') assert(parts('foldedLinen').length === 2 && item.userData.cleanLinenCart.casters === 4,
        '洁净被服周转车配置不完整');
      if (unit.type === 'janitorStation') assert(parts('janitorBasin').length === 2 && parts('janitorTap').length === 2
        && parts('mopRack').length === 1 && parts('mop').length === 2 && parts('cleaningBucket').length === 1,
        '洁具间须有独立双清洗位、两龙头、拖把卡夹架及清洁桶');
      if (unit.type === 'soiledBin') assert(parts('soiledLid').length === 1 && parts('binPedal').length === 1
        && item.userData.sealedSoiledBin?.closed && item.userData.sealedSoiledBin.casters === 4,
        '污物桶须有完整桶盖、脚踏板及四轮封闭周转结构');
      if (unit.type === 'soiledCart') assert(parts('soiledCartDoor').length === 1 && parts('soiledCartLid').length === 1
        && item.userData.sealedSoiledCart?.closed && item.userData.sealedSoiledCart.casters === 4,
        '污物车须有封闭车门、顶盖及四轮');
      if (unit.type === 'utilitySink') assert(parts('soiledBasin').length === 1 && parts('soiledTap').length === 1,
        '原图污物清洗池或独立龙头缺失');
      for (const stack of parts('foldedLinen')) {
        const box = new THREE.Box3().setFromObject(stack), centre = box.getCenter(new THREE.Vector3());
        const cloth = new Set(); stack.traverse(o => { if (o.isMesh) cloth.add(o); });
        const origin = new THREE.Vector3(centre.x, box.min.y + .004, centre.z);
        const hits = new THREE.Raycaster(origin, new THREE.Vector3(0, -1, 0), 0, .012).intersectObject(item, true);
        assert(hits.some(hit => !cloth.has(hit.object)), '被服必须实际落在层板或车台上：' + item.name);
      }
      result.types[unit.type] = (result.types[unit.type] || 0) + 1; result.units++;
    }
    for (const path of layout.routes) for (let k = 1; k < path.length; k++) for (let i = 0; i <= 40; i++) {
      const x = path[k - 1][0] + (path[k][0] - path[k - 1][0]) * i / 40;
      const z = path[k - 1][1] + (path[k][1] - path[k - 1][1]) * i / 40;
      assert(world.collision.clear(x, z, .235, false), '功能房间入口或操作通路受阻：' + layout.id + ' / ' + [x, z]);
      result.routeSamples++;
    }
    result.rooms++;
  }
  return result;
}

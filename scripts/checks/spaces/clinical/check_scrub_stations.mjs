// Check the installed fittings and basin depth, independent of model labels.
export function checkScrubStations(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const result = { stations: 0, taps: 0, accessorySightlines: 0, basinDepthRays: 0, approachSamples: 0 };
  h.scene.updateMatrixWorld(true);
  for (const world of h.built) {
    const stations = [];
    world.group.traverse(object => { if (object.userData.scrubStation) stations.push(object); });
    for (const station of stations) {
      const spec = station.userData.scrubStation, bank = world.floor.basinBanks.find(b => b.name === station.name);
      assert(bank && bank.taps === spec.taps && bank.width === spec.width && bank.depth === spec.depth,
        '刷手池必须保留原CAD工位数和尺寸：' + station.name);
      const expectedX = bank.at[0] + (station.name === '刷手准备三位刷手池' ? -.40 : station.name === 'DSA入口刷手池' ? .12 : 0);
      assert(Math.hypot(station.position.x - expectedX, station.position.z - bank.at[1]) < .001,
        '刷手池不得侵入原门脚踏开关预留：' + station.name);
      const components = new Map();
      station.traverse(object => {
        const kind = object.userData.scrubComponent;
        if (!kind) return;
        assert(!new THREE.Box3().setFromObject(object).isEmpty(), '刷手附件只有空标签而无实际网格：' + kind);
        if (!components.has(kind)) components.set(kind, []);
        components.get(kind).push(object);
      });
      for (const kind of ['感应龙头', '感应皂液器', '消毒剂瓶架', '镜面', '排水口'])
        assert(components.get(kind)?.length === bank.taps, '每个工位须有完整手卫生附件：' + station.name + '/' + kind);
      for (const kind of ['封闭擦手巾盒', '刷手计时器']) assert(components.get(kind)?.length === 1, '刷手区缺少' + kind);
      for (const kind of ['镜面', '刷手计时器']) for (const face of components.get(kind)) {
        const point = face.getWorldPosition(new THREE.Vector3()), normal = face.getWorldDirection(new THREE.Vector3());
        const hit = new THREE.Raycaster(point.clone().addScaledVector(normal, .32), normal.clone().negate(), 0, .34)
          .intersectObject(world.group, true)[0];
        assert(hit?.object === face, '刷手区镜面或计时器被背板覆盖：' + station.name);
        result.accessorySightlines++;
      }
      for (let i = 0; i < bank.taps; i++) {
        const x = (i - (bank.taps - 1) / 2) * bank.width / bank.taps;
        const at = station.localToWorld(new THREE.Vector3(x, .90, .045));
        const hit = new THREE.Raycaster(at, new THREE.Vector3(0, -1, 0), 0, .25).intersectObject(station, true)[0];
        assert(hit && hit.point.y > world.floor.y + .70 && hit.point.y < world.floor.y + .77,
          '刷手池须保留真实深槽，不能封成平面：' + station.name);
        result.basinDepthRays++;
      }
      const approach = station.localToWorld(new THREE.Vector3(0, 0, bank.depth / 2 + .47));
      assert(world.collision.clear(approach.x, approach.z, .235, false), '原刷手池前操作位受阻：' + station.name);
      result.approachSamples++; result.stations++; result.taps += bank.taps;
    }
  }
  assert(result.stations === 4 && result.taps === 8, '原图刷手及清洗池覆盖不足');
  return result;
}

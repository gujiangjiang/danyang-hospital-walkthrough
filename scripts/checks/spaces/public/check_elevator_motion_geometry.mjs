export function checkElevatorMotionGeometry(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw Error(message); };
  const park = (car, floor) => {
    assert(car.request(floor), car.id + ' 拒绝停靠 ' + floor + 'F');
    for (let i = 0; i < 300 && !(car.floor === floor && car.state === 'open' && car.door > .99); i++)
      car.update(.5, -10, { x: 0, z: 0 }, () => {});
    assert(car.floor === floor && car.state === 'open' && car.door > .99, car.id + ' 未在 ' + floor + 'F 开门');
  };
  const frame = h.frames.find(world => world.floor.id === 4);
  const landings = [];
  for (const id of ['DT1', 'DT2', 'DT3', 'DT4']) {
    assert(frame.floor.lifts.some(lift => lift.id === id), '4F 交通数据缺少' + id);
    const car = h.lifts.cars.find(item => item.id === id), landing = car?.landings.find(item => item.floor === 4);
    assert(car?.canRide(4) && landing?.panels.length === 2, '4F ' + id + ' 缺少两扇实体厅门');
    park(car, 4);
    car.door = 0;
    car.update(0, 4, { x: car.x, z: car.z }, () => {});
    h.scene.updateMatrixWorld(true);
    const leaf = landing.panels[0].mesh;
    assert(leaf.visible, '4F ' + id + ' 厅门叶片未显示');
    const target = leaf.getWorldPosition(new THREE.Vector3());
    const normal = new THREE.Vector3(car.nx, 0, car.nz);
    const start = target.clone().addScaledVector(normal, 1.2);
    const hit = new THREE.Raycaster(start, target.clone().sub(start).normalize(), 0, 1.25)
      .intersectObject(frame.group, true)[0];
    assert(hit?.object === leaf, '4F ' + id + ' 厅门被墙体遮挡');
    landings.push({ id, side: car.x < 40 ? '西侧' : '东侧' });
  }

  // Look at the door leaves, away from their original centre seam. Fixed
  // headers and landing floors must never pass in front of these surfaces.
  const belongs = (object, root) => {
    for (let node = object; node; node = node.parent) if (node === root) return true;
    return false;
  };
  let doorRays = 0;
  for (const cabin of h.lifts.cars) {
    const saved = { y: cabin.cabin.position.y, door: cabin.door };
    cabin.door = 0; cabin.update(0, -10, { x: 0, z: 0 }, () => {});
    for (const lower of [3, 7]) {
      const objects = [h.worlds.get(lower).group, h.worlds.get(lower + 1).group, cabin.cabin];
      for (const offset of [.45, 1.05, 1.8, 2.4, 3.0, 3.45, 4.05]) {
        cabin.cabin.position.y = (lower - 1) * 4.5 + offset;
        h.scene.updateMatrixWorld(true);
        const eye = cabin.cabin.localToWorld(new THREE.Vector3(0, 1.67, -1.05));
        for (const x of [-.4, -.18, .18, .4]) for (const y of [.35, .8, 1.4, 2.1]) {
          const point = cabin.cabin.localToWorld(new THREE.Vector3(x, y, -.064));
          const hit = new THREE.Raycaster(eye, point.clone().sub(eye).normalize(), 0, eye.distanceTo(point) + .1)
            .intersectObjects(objects, true)[0];
          assert(hit && belongs(hit.object, cabin.cabin), cabin.id + ' 经过' + lower + 'F门头或楼板时墙体穿入轿厢：' + offset + '/' + x + '/' + y);
          doorRays++;
        }
      }
    }
    cabin.cabin.position.y = saved.y;
    cabin.door = saved.door; cabin.update(0, -10, { x: 0, z: 0 }, () => {});
  }
  return { landings, doorRays };
}

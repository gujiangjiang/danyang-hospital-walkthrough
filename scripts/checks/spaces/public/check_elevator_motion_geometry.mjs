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
  let doorRays = 0, landingRays = 0;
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
    // Sample each fixed sill exactly as it crosses the door face. A coarse
    // floor-height sweep can miss the thin sill between its vertical samples.
    for (const landing of cabin.landings) {
      const objects = [cabin.cabin, landing.panels[0].mesh.parent];
      for (const height of [.35, 1.1, 2.1]) {
        cabin.cabin.position.y = (landing.floor - 1) * 4.5 + .018 - height;
        for (const object of objects) object.updateWorldMatrix(true, true);
        const eye = cabin.cabin.localToWorld(new THREE.Vector3(0, 1.67, -1.05));
        for (const x of [-cabin.width / 4, cabin.width / 4]) {
          const point = cabin.cabin.localToWorld(new THREE.Vector3(x, height, -.0965));
          const hit = new THREE.Raycaster(eye, point.clone().sub(eye).normalize(), 0, eye.distanceTo(point) + .002)
            .intersectObjects(objects, true)[0];
          assert(hit && belongs(hit.object, cabin.cabin), cabin.id + ' 经过' + landing.floor + 'F时固定门槛从内门板前扫过：' + height);
          landingRays++;
        }
      }
    }
    cabin.cabin.position.y = saved.y;
    cabin.door = saved.door; cabin.update(0, -10, { x: 0, z: 0 }, () => {});
  }
  return { landings, doorRays, landingRays };
}

export function checkElevatorOpenReveals(h, THREE, masonry) {
  const result = { stops: 0, revealRays: 0, crossingSteps: 0 };
  const exposed = [];
  let count = 0;
  const ray = new THREE.Raycaster(), direction = new THREE.Vector3(), normal = new THREE.Vector3();
  const bounds = new THREE.Box3();
  for (const car of h.lifts.cars) {
    const saved = { floor: car.floor, y: car.y, door: car.door, state: car.state, hold: car.hold };
    const at = (x, y, z) => car.cabin.localToWorld(new THREE.Vector3(x, y, z));
    for (const landing of car.landings) {
      const floor = landing.floor, world = h.worlds.get(floor);
      Object.assign(car, { floor, y: world.floor.y, door: 1, state: 'open', hold: 7.5 });
      car.cabin.position.y = car.y;
      car.update(0, floor, car, () => {});
      world.group.updateWorldMatrix(true, true);
      car.cabin.updateWorldMatrix(true, true);

      // Original piers on 建筑14–16: patient west 358 mm, east 180 mm;
      // emergency 240 mm except the thicker 2F pier. The hall beyond the
      // forward edge of the reveal may show the ordinary wall finish.
      const end = car.id.startsWith('JZ') ? (floor === 2 ? .288 : .240)
        : car.id === 'DT1' || car.id === 'DT2' ? .358 : .180;
      const width = car.cabinWidth / 2 + .1;
      const volume = new THREE.Box3().setFromPoints([at(-width, .10, -1.08), at(width, 2.40, end + .02)]);
      const meshes = [];
      for (const group of [world.group, car.cabin]) group.traverse(mesh => {
        if (!mesh.isMesh || !mesh.visible || mesh.material.transparent) return;
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        if (bounds.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld).intersectsBox(volume)) meshes.push(mesh);
      });
      for (const [x, z] of [[0, -1.05], [-.28, -.62], [.28, -.62], [0, -.42]]) {
        const eye = at(x, 1.67, z);
        for (const side of [-1, 1]) for (const y of [.40, 1.38, 2.15]) for (let i = 0; i <= 15; i++) {
          const point = at(side * (car.width / 2 - .19 + i * .025), y, 0);
          direction.subVectors(point, eye).normalize();
          ray.set(eye, direction);
          ray.far = eye.distanceTo(point) * (end - z) / -z;
          const hit = ray.intersectObjects(meshes, false)[0];
          if (hit && masonry.includes(hit.object.material)
            && Math.abs(normal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld).y) < .1) {
            const local = car.cabin.worldToLocal(hit.point);
            if (Math.abs(local.x) < car.cabinWidth / 2 && local.z > -.22 && local.z < end - .001) {
              count++;
              if (exposed.length < 12) exposed.push([car.id, floor, ...local.toArray().map(n => +n.toFixed(3))]);
            }
          }
          result.revealRays++;
        }
      }
      for (const side of [-.24, 0, .24]) for (let i = 0; i <= 16; i++) {
        const point = at(side, 0, -.42 + i * .07);
        if (!world.collision.clear(point.x, point.z, .235))
          throw Error(`${car.id} ${floor}F 金属门侧收口侵入通行净空：${side}/${i}`);
        result.crossingSteps++;
      }
      result.stops++;
    }
    Object.assign(car, saved);
    car.cabin.position.y = saved.y;
    car.update(0, saved.floor, car, () => {});
  }
  if (result.stops !== 114) throw Error('厅门侧收口检查缺少停靠位置：' + result.stops);
  if (count) throw Error(`开门时有 ${count} 条视线看见轿门或厅门侧的墙面：${JSON.stringify(exposed)}`);
  return result;
}

export function checkElevatorDoorTracking(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw Error(message); };
  const empty = { x: 0, z: 0 }, view = h.camera.clone();
  let rides = 0, samples = 0, maxDrift = 0;
  const advance = car => car.update(.25, -10, empty, () => {});
  const park = (car, floor) => {
    assert(car.request(floor), car.id + ' 拒绝停靠' + floor + 'F');
    for (let i = 0; i < 300 && !(car.floor === floor && car.state === 'open'); i++) advance(car);
    assert(car.floor === floor && car.state === 'open', car.id + ' 未到站开门');
  };
  const projected = car => {
    car.cabin.updateWorldMatrix(true, true);
    view.position.copy(car.cabin.localToWorld(new THREE.Vector3(0, 1.67, -1.05)));
    view.lookAt(car.cabin.localToWorld(new THREE.Vector3(0, 1.67, 0)));
    view.updateMatrixWorld(true);
    return car.innerPanels.flatMap(({ mesh }) => [-.5, .5].flatMap(x => [-.5, .5].map(y =>
      mesh.localToWorld(new THREE.Vector3(x, y, -.5)).project(view))));
  };
  for (const car of h.lifts.cars) {
    const savedFloor = car.floor, savedDoor = car.door;
    park(car, car.stops[0]);
    for (const stop of [car.stops.at(-1), car.stops[0]]) {
      assert(car.request(stop), car.id + ' 拒绝上下行检查');
      for (let i = 0; i < 10 && car.state !== 'travel'; i++) advance(car);
      assert(car.state === 'travel', car.id + ' 未进入行驶');
      const baseline = projected(car);
      for (let i = 0; i < 300 && car.state === 'travel'; i++) {
        const points = projected(car);
        for (const [index, point] of points.entries()) {
          const drift = Math.hypot(point.x - baseline[index].x, point.y - baseline[index].y);
          assert(drift < 1e-7, car.id + ' 升降时内门板相对轿厢移动');
          maxDrift = Math.max(maxDrift, drift);
        }
        assert(car.innerPanels.every(({ mesh }) => mesh.visible), car.id + ' 行驶中内门板消失');
        samples++;
        advance(car);
      }
      assert(car.floor === stop && car.state === 'opening', car.id + ' 未完成上下行');
      while (car.state !== 'open') advance(car);
      rides++;
    }
    park(car, savedFloor);
    car.door = savedDoor;
    car.update(0, -10, empty, () => {});
  }
  return { rides, samples, maxDrift };
}

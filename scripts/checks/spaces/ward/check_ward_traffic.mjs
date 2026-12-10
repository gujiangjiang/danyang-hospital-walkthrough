// Exercise the actual app panel, elevator state machine and landing collision.
export async function checkWardTraffic(h, THREE) {
  const assert = (condition, message) => { if (!condition) throw new Error(message); };
  const basementCars = ['DT3', 'DT5', 'JZ1', 'JZ2'];
  const panel = document.getElementById('lift');
  const button = floor => panel.querySelector(`[data-floor="${floor}"]`);
  const disabled = floor => button(floor)?.getAttribute('aria-disabled') === 'true';
  const wait = async (check, message) => {
    const deadline = performance.now() + 35000;
    while (!check()) {
      if (performance.now() > deadline) throw new Error(message);
      await new Promise(resolve => requestAnimationFrame(resolve));
    }
  };
  const result = { basementLandings: 0, rides: 0, walkSteps: 0, shaftRays: 0, reserveRooms: 0, upperStairs: 0, frameMaps: 0 };
  h.scene.updateMatrixWorld(true);
  assert(h.lifts.cars.length === 7, '旧西端或东北角不得残留电梯');
  for (const car of h.lifts.cars) {
    const servesBasement = basementCars.includes(car.id);
    assert(car.landings.some(l => l.floor === 0) === servesBasement, `${car.id} B1 实体厅门错误`);
    assert(car.stops.at(-1) === (car.id.startsWith('JZ') ? 15 : 16), `${car.id} 楼层终点错误`);
    const x = car.x - car.nx * .85, z = car.z - car.nz * .85;
    const hits = new THREE.Raycaster(new THREE.Vector3(x, .04, z), new THREE.Vector3(0, -1, 0), 0, .10)
      .intersectObject(h.built[0].group, true);
    assert(!!hits.length !== servesBasement, `${car.id} 1F 楼板井口错误`);
    result.shaftRays++;
    h.ui.elevator(car);
    assert(!!button(0) === servesBasement && !disabled(0) && !disabled(15), `${car.id} 面板停靠错误`);
    assert(JSON.stringify([...panel.querySelectorAll('[data-floor]')].map(b => +b.dataset.floor)) === JSON.stringify(car.stops),
      `${car.id} 面板必须只显示本梯停靠楼层`);
    assert(car.id.startsWith('JZ') ? !button(16) : !disabled(16), `${car.id} 16F停靠显示错误`);
    panel.close();
    if (servesBasement) result.basementLandings++;
    else assert(!car.request(0), `${car.id} 不应接受 B1 呼梯`);
  }

  for (const room of h.basement.floor.districts.filter(room => room.kind === 'spare')) {
    assert(!h.basement.collision.clear(room.x, room.z), `${room.name} 不应开放漫游`);
    const hit = new THREE.Raycaster(new THREE.Vector3(room.x, -4, room.z), new THREE.Vector3(0, -1, 0), 0, 1)
      .intersectObject(h.basement.group, true)[0];
    assert(hit && Math.abs(hit.point.y + 4.5) < .003, `${room.name} 还留有井道`);
    result.reserveRooms++;
  }
  for (const id of ['LT1', 'LT2']) for (let level = 4; level < 16; level++) {
    const flight = h.staircases.group.getObjectByName(`${id} · ${level}–${level + 1}F`);
    assert(flight?.children.length && flight.position.y === (level - 1) * 4.5, `${id} ${level}F 缺少梯段`);
    result.upperStairs++;
  }

  const walk = (car, to) => {
    const p = h.player.position;
    const x = car.x + car.nx * to, z = car.z + car.nz * to;
    const distance = Math.hypot(x - p.x, z - p.z), steps = Math.ceil(distance / .025);
    h.player.yaw = Math.atan2(p.x - x, p.z - z);
    h.player.keys.add('KeyW'); h.player.keyDeadline = Infinity;
    for (let i = 0; i < steps; i++) {
      h.player.speed = 1.72;
      h.player.update(distance / steps / 1.72, h.staircases.navigation(h.basement, p), false);
      result.walkSteps++;
    }
    h.player.resetInput();
    assert(Math.hypot(p.x - x, p.z - z) < .002, `${car.id} B1 厅门无法实际步行通过：${[p.x, p.z]}`);
  };
  for (const id of basementCars) {
    const car = h.lifts.cars.find(c => c.id === id);
    await h.go(car.floor, car.x - car.nx * .86, car.z - car.nz * .86, car.x, car.z);
    h.ui.elevator(car);
    button(0).click();
    await wait(() => !panel.open && car.floor === 0 && car.door > .9 && h.player.position.y === -4.5,
      `${id} 未到达 B1 并开门`);
    result.rides++;
    walk(car, .80);
    walk(car, -.86);
    h.ui.elevator(car);
    button(1).click();
    await wait(() => !panel.open && car.floor === 1 && car.door > .9 && h.player.position.y === 0, `${id} 未返回 1F`);
    result.rides++;
  }

  const select = document.getElementById('structureLevel');
  const selector = document.getElementById('guideLevel');
  h.ui.guide(0);
  for (const floor of [0, ...Array.from({ length: 13 }, (_, i) => i + 4)]) {
    select.value = String(floor);
    select.dispatchEvent(new Event('change'));
    assert(selector.textContent.startsWith(floor ? `${floor}F` : 'B1'), '框架地图楼层未同步');
    result.frameMaps++;
  }
  h.ui.closeGuide();
  return result;
}

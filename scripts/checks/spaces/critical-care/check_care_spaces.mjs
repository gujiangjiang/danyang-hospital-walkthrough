import { checkEastDutyRoom } from '../staff/check_duty_layouts.mjs';

export function checkTreatmentRooms(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const cases = [
    [1, '抢救大厅', 1, [27.599, 21.1535], [[26.89, 21.1535], [28.63, 21.1535], [28.63, 21.07]], [28.793, 22.6925]],
    [2, '输液区', 2, [18.489, 19.4735], [[19.13, 19.4735], [17.67, 19.4735], [17.67, 19.86], [15.77, 20.12], [15.57, 20.56]], [15.922, 19.169]],
    [3, '急诊病房', 2, [27.599, 12.7885], [[28.37, 12.7885], [26.23, 12.7885], [26.23, 13.03]]],
    [3, 'EICU', 2, [5.2685, 27.301], [[5.2685, 26.65], [5.2685, 28.17], [4.60, 28.17]]],
  ];
  let counterRuns = 0, doorModes = 0, walkingSamples = 0, insetSinks = 0;
  h.scene.updateMatrixWorld(true);
  for (const [floor, unit, count, [x, z], path, sink] of cases) {
    const b = h.built[floor - 1], name = `${unit} · 治疗室`;
    const cabinets = b.group.getObjectsByProperty('name', `${name} · 配药台及玻璃吊柜`);
    assert(cabinets.length === count && cabinets.every(g => g.children.some(o => o.material?.transparent)),
      `${name}缺少配药台或玻璃门吊柜`);
    assert(b.group.getObjectByName(`${name} · 蓝色双抽屉治疗车`)?.userData.treatmentCart, `${name}缺少统一的蓝色治疗车`);
    if (floor === 1) {
      const linen = b.group.getObjectByName('抢救大厅 · 布草车');
      const bounds = linen && new THREE.Box3().setFromObject(linen);
      assert(bounds && bounds.min.z > 23.23 && cabinets.every(cabinet => !bounds.intersectsBox(new THREE.Box3().setFromObject(cabinet))),
        '布草车须停在抢救大厅，不能阻碍治疗室配药柜加载');
    }
    counterRuns += cabinets.length;
    if (sink) {
      const hit = new THREE.Raycaster(new THREE.Vector3(sink[0], b.floor.y + 1.34, sink[1]),
        new THREE.Vector3(0, -1, 0), 0, .65).intersectObject(b.group, true)[0];
      assert(hit && Math.abs(hit.point.y - b.floor.y - .788) < .005, `${name}的洗手池须嵌入台面`);
      insetSinks++;
    }
    const door = b.doors.find(d => Math.hypot(d.x - x, d.z - z) < .003);
    assert(door?.label === '治疗室 · 开门', `${name}门牌与开门提示须指向治疗室`);
    for (const mode of ['auto', 'manual']) {
      door.hold = 0; door.update(10, null, 'manual');
      if (mode === 'manual') door.activate();
      door.update(.55, { x: path[0][0], z: path[0][1] }, mode);
      assert(door.open > .99, `${name}原门无法开启：${mode}`);
      for (let i = 1; i < path.length; i++) {
        const [a, b0] = path[i - 1], [c, d] = path[i];
        const steps = Math.ceil(Math.hypot(c - a, d - b0) / .04);
        for (let j = 0; j <= steps; j++) {
          assert(b.collision.clear(a + (c - a) * j / steps, b0 + (d - b0) * j / steps, .235), `${name}通道被陈设占用`);
          walkingSamples++;
        }
      }
      doorModes++;
    }
    door.hold = 0; door.update(10, null, 'manual');
  }
  return { rooms: cases.length, counterRuns, doorModes, walkingSamples, insetSinks };
}

// Inspect actual staff furniture and the meeting layout, including
// complete collisions, visible screen/logo faces and continuous walking.
export function checkCareSpaces(h, THREE) {
  const assert = (ok, text) => { if (!ok) throw new Error(text); };
  const b = h.built[1], y0 = b.floor.y;
  const result = { staffBeds: 0, meetingChairs: 0, furnitureVertices: 0, screenRays: 0, logoRays: 0, computerSupport: 0 };
  h.scene.updateMatrixWorld(true);
  const all = [], wardrobes = [];
  b.group.traverse(o => {
    if (o.userData.staffBed) all.push(o);
    if (o.name.startsWith('急诊值班室 · 入口窄柜')) wardrobes.push(o);
  });
  const dutyBeds = all.filter(o => o.name.startsWith('急诊值班室 · 值班木床')).sort((a, z) => a.position.z - z.position.z);
  assert(dutyBeds.length === 4, '南侧急诊值班室须按原图有四张值班床');
  result.eastDuty = checkEastDutyRoom(h, THREE);
  result.staffBeds += result.eastDuty.beds;
  const otherBeds = all.filter(o => o.userData.reviewedDuty?.role === 'bed');
  assert(otherBeds.filter(o => o?.userData.reviewedDuty?.id === 'lab-duty').length === 2,
    '检验科值班室须按原图保留南北两张普通床');
  for (const bed of [...dutyBeds, ...otherBeds]) {
    assert(bed?.userData.staffBed.domestic, '二层医护值班房必须使用普通床');
    const box = new THREE.Box3().setFromObject(bed);
    assert(box.max.y - y0 < .85 && Math.min(box.max.x - box.min.x, box.max.z - box.min.z) < 1,
      '普通床不应保留病床护栏或宽轮架');
    result.staffBeds++;
  }
  const westBeds = dutyBeds.filter(o => o.position.x < 45.85), eastBeds = dutyBeds.filter(o => o.position.x > 45.85);
  assert(westBeds.length === 2 && eastBeds.length === 2, '四张床须左右各两张');
  const bounds = dutyBeds.map(o => new THREE.Box3().setFromObject(o));
  for (const pair of [westBeds, eastBeds]) {
    const [north, south] = pair.map(o => new THREE.Box3().setFromObject(o));
    assert(pair[0].getWorldDirection(new THREE.Vector3()).z > .999
      && pair[1].getWorldDirection(new THREE.Vector3()).z < -.999
      && Math.abs(north.min.x - south.min.x) < .01 && south.min.z >= north.max.z,
      '每侧两床须脚对脚，床头分朝北、南，实际床架不得重叠');
  }
  result.dutyAisleWidth = Math.min(...eastBeds.map(o => new THREE.Box3().setFromObject(o).min.x))
    - Math.max(...westBeds.map(o => new THREE.Box3().setFromObject(o).max.x));
  assert(result.dutyAisleWidth > 1.6, '左右床列之间须保留中央通道');
  const desk = b.group.getObjectByName('急诊值班室 · 电脑桌');
  assert(desk?.children.some(o => o.userData.desktopComputer)
    && Math.abs(desk.position.x - 45.849) < .01 && desk.position.z > 21.8,
    '南端中央须设一张完整电脑桌');
  const dutyDesktop = new THREE.Box3().setFromObject(desk);
  assert(dutyDesktop.max.z < 22.248 && bounds.every(box => !box.intersectsBox(dutyDesktop)),
    '电脑桌不得侵入原柱或四张床');
  const chair = b.group.getObjectByName('急诊值班室 · 电脑椅');
  assert(chair && chair.position.z < desk.position.z, '电脑椅须位于中央通道可到达的一侧');
  const banks = wardrobes.map(o => new THREE.Box3().setFromObject(o)).sort((a, z) => a.min.z - z.min.z);
  assert(banks.length === 2, '入口东侧实墙须有两个独立窄柜');
  assert(banks.every(box => box.min.x >= 47.04 && box.max.x < 47.57
    && box.min.z > 17.47 && box.max.z < 18.30 && box.max.y < y0 + 1.90
    && bounds.every(bed => !box.intersectsBox(bed)))
    && banks[0].max.z < banks[1].min.z
    && wardrobes.every(o => o.getWorldDirection(new THREE.Vector3()).x < -.999),
    '两个窄柜须贴东墙、朝向室内，并避开入口、床头和南侧内窗');
  result.dutyWardrobes = banks.length;
  result.dutyWindowRays = 0;
  for (const x of [46.12, 46.70, 47.27]) for (const y of [1.45, 1.95, 2.35]) {
    const hits = new THREE.Raycaster(new THREE.Vector3(x, y0 + y, 23.5), new THREE.Vector3(0, 0, -1), 0, 3.1)
      .intersectObjects([...dutyBeds, ...wardrobes, desk], true).filter(hit => !hit.object.material.transparent);
    assert(hits.length === 0, '急诊值班室家具不可遮挡南侧内窗'); result.dutyWindowRays++;
  }
  const room = b.group.getObjectByName('急诊示教会议室');
  assert(room && room.userData.meetingRoom, '缺少专用示教会议室');
  const table = room.children.find(o => o.userData.meetingFurniture === 'table');
  assert(table && Math.abs(table.position.x - 38.693) < .01 && Math.abs(table.position.z - 19.575) < .01,
    '中央长桌须从原位向西退0.75米');
  const chairs = room.children.filter(o => o.userData.meetingFurniture === 'chair');
  const sideSeats = chairs.filter(o => Math.abs(o.position.x - table.position.x) < 2);
  assert(chairs.length === 14 && sideSeats.length === 12 && sideSeats.filter(o => o.position.z < table.position.z).length === 6,
    '长桌两侧须各有6席，西端短边须有2席');
  assert(chairs.filter(o => !sideSeats.includes(o)).every(o => o.position.x < table.position.x - 2
    && o.getWorldDirection(new THREE.Vector3()).x > .999), '短边两席须位于西端并朝向东侧讲台');
  for (const c of chairs) {
    const inward = new THREE.Vector3(0, 0, 1).transformDirection(c.matrixWorld);
    const towardTable = new THREE.Vector3(table.position.x - c.position.x, 0, table.position.z - c.position.z);
    assert(inward.dot(towardTable) > .5, '会议椅须朝向长桌');
    result.meetingChairs++;
  }
  const furniture = room.children.filter(o => ['table', 'chair', 'stage', 'lectern'].includes(o.userData.meetingFurniture));
  for (const item of furniture) item.traverse(mesh => {
    if (!mesh.isMesh) return;
    const position = mesh.geometry.attributes.position;
    for (let i = 0; i < position.count; i++) {
      const p = mesh.localToWorld(new THREE.Vector3().fromBufferAttribute(position, i));
      if (p.y < y0 + .02 || p.y > y0 + 1.8) continue;
      assert(!b.collision.clear(p.x, p.z, .008, false), '会议家具的实际外伸须参与碰撞：' + item.name);
      result.furnitureVertices++;
    }
  });
  const screen = room.children.find(o => o.userData.meetingFurniture === 'screen');
  const face = screen?.children.find(o => o.userData.meetingScreen);
  assert(face && face.material.map && face.material.toneMapped === false, '须有真实示教屏面');
  assert(screen.position.x > 43.8 && Math.abs(screen.position.z - (16.708 + 22.61) / 2) < .01
    && face.getWorldDirection(new THREE.Vector3()).x < -.99, '大屏须在东墙中央并朝向室内');
  for (const dz of [-.8, 0, .8]) {
    const target = face.localToWorld(new THREE.Vector3(dz, .12, 0));
    const origin = target.clone().add(new THREE.Vector3(-2.2, 0, 0));
    const hit = new THREE.Raycaster(origin, target.clone().sub(origin).normalize(), 0, 2.3)
      .intersectObject(b.group, true).find(v => !v.object.material.transparent);
    assert(hit?.object === face, '会议大屏须朝室内且保持可见'); result.screenRays++;
  }
  const stage = room.children.find(o => o.userData.meetingFurniture === 'stage');
  const lectern = room.children.find(o => o.userData.meetingFurniture === 'lectern');
  const platform = new THREE.Box3().setFromObject(stage);
  assert(platform.min.x > 41.8 && platform.max.x > 43.8 && platform.min.z > 18.40
    && platform.min.z < 18.45 && platform.max.z > 22.55 && lectern?.position.x > 43 && lectern.position.z > 21.4,
    '连续平台须覆盖东墙前部并留出北侧方形入口，讲话桌保留东南角');
  for (const z of [18.60, 19.60, 20.60, 21.60, 22.40]) {
    const top = new THREE.Raycaster(new THREE.Vector3(42.50, y0 + .5, z), new THREE.Vector3(0, -1, 0), 0, .6)
      .intersectObject(stage, true)[0];
    assert(top && Math.abs(top.point.y - y0 - .18) < .002, '平台须连续、等高且没有中间断口');
  }
  assert(lectern.getWorldDirection(new THREE.Vector3()).x < -.9 && Math.abs(lectern.rotation.y + Math.PI / 2) > .1,
    '讲话桌应斜置面向听众');
  const pc = lectern.children.find(o => o.userData.meetingComputer);
  assert(pc, '讲话桌上须有完整电脑');
  const computerParts = new Set(); pc.traverse(o => computerParts.add(o));
  for (const point of [[0, .03, -.02], [0, .014, .24]]) {
    const at = pc.localToWorld(new THREE.Vector3(...point));
    const support = new THREE.Raycaster(at, new THREE.Vector3(0, -1, 0), 0, .05)
      .intersectObject(lectern, true).find(v => !computerParts.has(v.object));
    assert(support, '电脑底座和键盘须落在讲话桌台面内'); result.computerSupport++;
  }
  let logo;
  lectern.traverse(o => { if (o.userData.meetingEmblem) logo = o; });
  assert(logo, '讲话桌正面须安装原医院院徽');
  const centre = logo.getWorldPosition(new THREE.Vector3());
  const normal = new THREE.Vector3(0, 0, 1).transformDirection(logo.matrixWorld);
  const hit = new THREE.Raycaster(centre.clone().addScaledVector(normal, 1), normal.clone().negate(), 0, 1.1)
    .intersectObject(b.group, true)[0];
  assert(hit && hit.point.distanceTo(centre) < .06, '院徽须位于讲话桌外表面'); result.logoRays++;
  const verifyTravel = (world, name, paths, doors) => {
    const travel = { routeSamples: 0, playerSteps: 0, doorModes: 0 };
    for (const path of paths) for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], z = path[i], n = Math.ceil(Math.hypot(z[0] - a[0], z[1] - a[1]) / .04);
      for (let j = 0; j <= n; j++) {
        const x = a[0] + (z[0] - a[0]) * j / n, pz = a[1] + (z[1] - a[1]) * j / n;
        assert(world.collision.clear(x, pz, .40, false), `${name}0.80米通路受阻：${x},${pz}`);
        travel.routeSamples++;
      }
    }
    try {
      for (const mode of ['manual', 'auto']) {
        for (const route of paths) {
          h.go(world.floor.id, ...route[0], ...route[1]);
          const player = h.player, p = player.position;
          for (const d of doors) { d.hold = 0; d.update(10, null, 'manual'); }
          for (const target of [...route.slice(1), ...route.slice(0, -1).reverse()]) {
            player.keys.add('KeyW'); player.keyDeadline = Infinity;
            const count = Math.ceil(Math.hypot(p.x - target[0], p.z - target[1]) / .025);
            for (let j = 0; j < count + 100; j++) {
              const remaining = Math.hypot(p.x - target[0], p.z - target[1]);
              if (remaining < .0001) break;
              const dt = Math.min(.025, remaining) / 1.72;
              player.yaw = Math.atan2(p.x - target[0], p.z - target[1]);
              for (const d of doors) {
                if (mode === 'manual' && Math.hypot(p.x - d.x, p.z - d.z) < d.range) d.activate();
                d.update(dt, p, mode);
              }
              player.speed = 1.72; player.update(dt, world.collision, false); travel.playerSteps++;
            }
            assert(Math.hypot(p.x - target[0], p.z - target[1]) < .001, `${name}实际往返受阻：${mode} / ${target}`);
          }
          player.resetInput();
        }
        travel.doorModes++;
      }
    } finally { h.player.resetInput(); for (const d of doors) { d.hold = 0; d.update(10, null, 'manual'); } }
    return travel;
  };
  for (const door of b.doors) { door.hold = 0; door.update(10, null, 'manual'); }
  const meetingDoors = b.doors.filter(d => Math.hypot(d.x - 42.94, d.z - 16.578) < 1
    || Math.hypot(d.x - 34.80, d.z - 18.828) < 1);
  assert(meetingDoors.length === 2, '会议室两处原门须保留');
  Object.assign(result, verifyTravel(b, '会议室', [
    [[42.93, 15.95], [42.93, 17.55], [41.28, 17.55], [41.28, 21.82], [35.50, 21.82], [35.50, 18.83], [34.20, 18.83]],
    [[42.93, 15.95], [42.93, 17.68], [35.50, 17.68], [35.50, 18.83]],
  ], meetingDoors));
  const dutyDoor = b.doors.find(d => Math.hypot(d.x - 46.173, d.z - 16.58) < .01);
  assert(dutyDoor, '急诊值班室原双扇门须保留');
  result.dutyTravel = verifyTravel(b, '急诊值班室', [
    [[46.173, 16], [46.173, 17.50], [45.85, 17.80], [45.85, 20.80], [45.85, 20.95]],
    [[45.85, 17.80], [46.60, 17.80]],
    [[45.85, 19.29], [45.44, 19.29]], [[45.85, 19.29], [46.25, 19.29]],
    [[45.85, 20.80], [45.44, 20.80]], [[45.85, 20.80], [46.25, 20.80]],
  ], [dutyDoor]);

  const ground = h.built[0], name = '医务人员休息室';
  const beds = ['北床', '南床'].map(side => ground.group.getObjectByName(`${name} · ${side}`));
  assert(beds.every(bed => bed?.userData.staffBed.domestic && bed.getWorldDirection(new THREE.Vector3()).x < -.999),
    '一层医务人员休息室须用两张床头朝东的普通值班床');
  const [north, south] = beds.map(o => new THREE.Box3().setFromObject(o));
  assert(north.min.z < 8.25 && north.max.z < 9.326 && south.min.z > 10.524 && south.max.z > 11.58
    && [north, south].every(box => box.max.x > 33.79 && box.max.x < 33.84),
    '床位须沿东墙分列设备井双扇门南北两侧');
  const restDesk = ground.group.getObjectByName(`${name} · 床尾电脑桌`);
  assert(restDesk?.children.some(o => o.userData.desktopComputer), '南床尾须有电脑桌');
  const desktop = new THREE.Box3().setFromObject(restDesk);
  assert(desktop.max.x <= south.min.x + .01 && desktop.max.x > south.min.x - .10
    && desktop.min.z > 10.9 && desktop.max.z < 11.658, '电脑桌应与原图一样接近南床床尾');
  const cabinet = ground.group.getObjectByName(`${name} · 西墙衣柜`);
  assert(cabinet, '西墙门后须有衣柜');
  const wardrobe = new THREE.Box3().setFromObject(cabinet);
  assert(wardrobe.min.x >= 29.688 && wardrobe.min.x < 29.73 && wardrobe.max.x - wardrobe.min.x >= .57
    && wardrobe.min.z > 10.244 && wardrobe.max.z < 11.658, '衣柜须贴西墙实墙段并避开入口');
  const restDoors = [[29.599, 9.7455], [33.93, 9.925]].map(([x, z]) =>
    ground.doors.find(d => Math.hypot(d.x - x, d.z - z) < .01));
  assert(restDoors.every(Boolean), '原M1023入口和设备井双扇门须保留');
  result.resusRestBeds = beds.length;
  result.resusRestTravel = verifyTravel(ground, name, [
    [[28.86, 9.7455], [30.70, 9.7455], [31.72, 9.928], [33.36, 9.925]],
    [[30.70, 9.7455], [30.723, 10.59]],
    [[31.72, 9.928], [31.54, 10.31]],
  ], restDoors);
  return result;
}

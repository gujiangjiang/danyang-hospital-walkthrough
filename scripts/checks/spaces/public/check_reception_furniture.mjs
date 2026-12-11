import { wheelchair } from '../../../../src/models/equipment/medical/mobility/wheelchair.js';
import { finish } from '../../../../src/render/materials/finishes.js';
import { MAT } from '../../../../src/render/materials/palette.js';
import { ceilingFittings, ceilingZoneAt } from '../../../../src/building/ceilings/layout.js';
import { rectangle } from '../../../../src/scene/spatial/polygons.js';
import { footprintsOverlap } from '../../../../src/scene/spatial/opening-clearance.js';

export function checkReceptionFurniture(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const vec = (x, y, z) => new THREE.Vector3(x, y, z);
  const cast = (object, from, direction, length) => new THREE.Raycaster(from, direction, 0, length)
    .intersectObject(object, true);
  const opaque = hit => !hit.object.material.transparent;
  const heightAt = (counter, x, z) => cast(counter, counter.localToWorld(vec(x, 1.5, z)), vec(0, -1, 0), 1)
    .find(opaque)?.point.y - counter.getWorldPosition(vec()).y;
  const frontHit = (counter, x, y, z, direction) => cast(counter, counter.localToWorld(vec(x, y, z)),
    counter.getWorldDirection(vec()).multiplyScalar(direction), .42).find(opaque);
  const counterRay = (root, counter, origin, axis, length = .23) => cast(root, counter.localToWorld(vec(...origin)),
    vec(...axis).applyQuaternion(counter.getWorldQuaternion(new THREE.Quaternion())), length);
  const near = (actual, expected) => Math.abs(actual - expected) < .008;
  const result = { nurseStations: 0, finishedEnds: 0, highReturns: 0, wallJoints: 0, kneePaths: 0, shelfPaths: 0,
    triageCorners: 0, patientDevices: 0, triageWindowPaths: 0, kiosks: 0, inpatientKiosks: 0,
    inpatientSeats: 0, wheelchairs: 0 };

  h.scene.updateMatrixWorld(true);
  const stations = [[1, '抢救大厅', 2, 5.31, 2.10, 1.60], [3, 'EICU', 2, 4.686, 1.96, 1.316],
    [3, '急诊病房', 4, 6.482, 2.68, .72, [1, 2.701]]];
  for (const [floor, unit, expectedSeats, length, bendStart, returnEnd, wallJoin] of stations) {
    const scene = h.built[floor - 1].group;
    const counter = scene.getObjectByName(`${unit} · 护士站工作台`);
    assert(counter, `${unit}缺少护士站工作台`);
    const tops = Array.from({ length: 19 }, (_, i) => heightAt(counter, .21 + i * (length - .42) / 18, -.13));
    assert(near(tops[0], .99) && near(tops.at(-1), .76) && tops.slice(1).every((y, i) => y <= tops[i] + .008),
      `${unit}须从高端一次过渡到低端`);
    const crest = heightAt(counter, bendStart + .03, -.13);
    const foot = heightAt(counter, bendStart + .45, -.13);
    assert(crest > .986 && crest < .9898 && foot > .7602 && foot < .764, `${unit}过渡弧线两端须平顺接入平台`);
    for (const x of [.21, length / 2, length - .21])
      for (const [y, material] of [[.025, MAT.wardrobePlinth], [.104, MAT.wardrobePlinth], [.106, finish.panel]])
        assert(frontHit(counter, x, y, .075, -1)?.object.material === material, `${unit}的落地踢脚须与墙面105毫米高度一致`);
    for (const [x, side, height] of [[0, -1, .99], [length, 1, .76]]) {
      const sideHit = (depth, y) => counterRay(counter, counter, [x + side * .06, y, -depth], [-side, 0, 0]).find(opaque);
      for (const depth of [.145, .28, .57])
        assert(Math.abs(sideHit(depth, .36)?.distance - .06) < .002, `${unit}侧面包边须从转角连续延伸`);
      assert(Math.abs(sideHit(.46, .026)?.distance - .069) < .002, `${unit}侧面踢脚须连续落地`);
      assert([.23, .52].every(depth => sideHit(depth, height - .053)?.object.material === finish.teal),
        `${unit}侧面须延续青绿收边`);
      result.finishedEnds++;
    }
    const upperReturn = [[.039, -.049], [.15, -.23], [.15, -.46], [.15, -returnEnd + .025]];
    assert(upperReturn.every(([x, z]) => near(heightAt(counter, x, z), .99)), `${unit}高台须连续转入短边`);
    for (const y of [.83, .91]) {
      const hit = counterRay(counter, counter, [.39, y, -.54], [-1, 0, 0], .42).find(opaque);
      assert(hit?.distance > .34 && hit.distance < .37, `${unit}高台回折下方须保留收纳净空`);
      result.shelfPaths++;
    }
    result.highReturns++;
    if (wallJoin) {
      const [side, depth] = wallJoin;
      const x = (side < 0 ? 0 : length) - side * .021;
      const height = side < 0 ? .99 : .76;
      for (const y of [.025, .46, height - .056]) {
        const casing = counterRay(counter, counter, [x, y, -depth - .08], [0, 0, 1]).find(opaque);
        const wall = counterRay(scene, counter, [x, y, -depth + .08], [0, 0, -1]).find(hit => {
          if (!opaque(hit)) return false;
          for (let node = hit.object; node; node = node.parent) if (node === counter) return false;
          return true;
        });
        assert(casing && wall && casing.point.distanceTo(wall.point) < .003, `${unit}外包边须接到墙面`);
      }
      assert(near(heightAt(counter, x, -depth + .003), height), `${unit}靠墙端的外缘须有台面收口`);
      result.wallJoints++;
    }
    if (unit === 'EICU') {
      // 建筑16: stop at the solid furniture line, clear of the dashed opening and the glazed sill.
      const bounds = new THREE.Box3().setFromObject(counter, true);
      const opening = 5.690 - bounds.max.x;
      assert(near(opening, .800) && bounds.max.z <= 27.210 && bounds.max.z > 27.20,
        'EICU 台柜须留出北端 800 mm 出入口，并在治疗室窗台前收口');
      for (let i = 0; i <= 30; i++) {
        assert(h.built[2].collision.clear(5.285, 21.84 + i * .05, .235, false), 'EICU 护士站北端柜口须可步行进入');
      }
      result.eicuOpening = +opening.toFixed(3);
    }
    for (const x of [.35, .52]) for (const y of [.84, .91]) {
      const hit = frontHit(counter, x, y, -.37, 1);
      assert(hit?.distance > .29 && hit.distance < .34, `${unit}高台下必须能从内侧伸入收纳格`);
      result.shelfPaths++;
    }
    const seats = [];
    scene.traverse(o => { if (o.name === `${unit} · 护士站工位椅`) seats.push(o); });
    assert(seats.length === expectedSeats, `${unit}缺少原有工位椅`);
    for (const seat of seats) {
      for (const x of [-.28, 0, .28]) for (const y of [.15, .45, .68]) {
        const from = seat.localToWorld(vec(x, y, .27));
        assert(!cast(counter, from, seat.getWorldDirection(vec()), .54).some(opaque),
          `${unit}护士站工位腿部空间被柜体占用`);
        result.kneePaths++;
      }
    }
    result.nurseStations++;
  }

  const first = h.built[0].group;
  result.triage = checkTriageCounter(h, THREE);
  result.triageCorners = result.triage.corners;
  result.patientDevices = result.triage.patientDevices;

  const diagonal = Math.SQRT1_2, normal = vec(diagonal, 0, diagonal);
  const throughWindow = (offset, y, length) => cast(first,
    vec(26.263 + offset * diagonal, y, 42.434 - offset * diagonal).addScaledVector(normal, -1.20), normal, length);
  for (const offset of [-.42, .42]) for (const y of [1.65, 1.93, 2.28, 2.82, 3.10]) {
    const hits = throughWindow(offset, y, 1.40);
    assert(hits.filter(hit => hit.object.userData.architecturalGlass).length === 1
      && hits.some(hit => hit.object.userData.architecturalGlass?.kind === 'curtain-wall') && !hits.some(opaque),
      '预检分诊采光口在室内栏杆上方须直达唯一外层幕墙玻璃，不能有内窗或背板遮挡');
    result.triageWindowPaths++;
  }
  for (const y of [.04, .52, .82, 2.82, 3.10]) {
    const behindGuard = vec(26.263, y, 42.434).addScaledVector(normal, -.92);
    assert(!cast(first, behindGuard, normal, .32).some(opaque),
      '独立栏杆后的装饰框内须保持地面至吊顶开口，不能残留上下封板');
  }
  const backdropPlane = vec(26.263, 0, 42.434).addScaledVector(normal, -.85);
  assert(h.built[0].collision.clear(backdropPlane.x, backdropPlane.z, .02, false),
    '背景墙全高开口内不能残留原整幅装饰墙的隐形碰撞');

  first.traverse(o => {
    if (o.name.startsWith('探视门厅 · ') && o.userData.waitingBenchRow) {
      assert(o.children.filter(bench => bench.userData.waitingBench?.seats === 3).length === 2,
        '探视门厅每处候诊须有两把独立三座椅');
      result.inpatientSeats += o.userData.waitingBenchRow.seats;
    }
    if (o.name !== '自助服务终端') return;
    const screen = o.getObjectByName('自助终端 · 竖屏');
    const logo = o.getObjectByName('丹阳市人民医院院徽');
    const name = o.getObjectByName('自助终端 · 丹阳市人民医院');
    assert(screen?.geometry.parameters.height > screen?.geometry.parameters.width && logo && name
      && logo.position.y < .8 && name.position.y < logo.position.y, '自助终端须有竖屏及下部院徽与院名');
    const model = o.clone();
    model.rotation.y = 0;
    const bounds = new THREE.Box3().setFromObject(model, true);
    assert(near(bounds.min.y, 0) && bounds.max.x - bounds.min.x < .61 && bounds.max.z - bounds.min.z < .53,
      '自助终端须落地且不超出原停放范围');
    result.kiosks++;
    if (o.userData.selfKiosk?.area === '住院部门厅') {
      assert(h.built[0].collision.clear(o.position.x + .68 * Math.sin(o.rotation.y),
        o.position.z + .68 * Math.cos(o.rotation.y), .235, false), '自助终端前方须有可站立空间');
      result.inpatientKiosks++;
    }
  });
  assert(result.kiosks === 9 && result.inpatientKiosks === 5, '急诊4台、探视门厅5台自助终端须全部落位');
  assert(result.inpatientSeats === 24, '探视门厅西北两排及南侧两处合计应有24席');

  const model = wheelchair();
  const bounds = new THREE.Box3().setFromObject(model);
  const axle = new THREE.Box3().setFromObject(model.getObjectByName('轮椅 · 后轮轴'));
  assert(bounds.max.x - bounds.min.x < .64 && near(bounds.min.y, 0)
    && axle.min.x > bounds.min.x + .02 && axle.max.x < bounds.max.x - .02, '轮椅后轴须收在后轮内，轮胎须落地');
  for (const b of h.built) b.group.traverse(o => { if (o.name === '轮椅') result.wheelchairs++; });
  assert(result.wheelchairs === 3, '原轮椅停放点须使用修正后的模型');
  result.guideCounter = checkGuideCounter(h, THREE);
  result.guideHeader = checkGuideHeader(h, THREE);
  result.triageHeader = checkTriageHeader(h, THREE);
  return result;
}

export function checkGuideHeader(h, THREE) {
  return checkReceptionHeader(h, THREE, '导医');
}

export function checkTriageHeader(h, THREE) {
  return checkReceptionHeader(h, THREE, '预检分诊');
}

function checkReceptionHeader(h, THREE, title) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const scene = h.built[0].group, board = scene.getObjectByName(`${title} · 双面吊牌`);
  assert(board?.userData.sign?.kind === 'station' && board.userData.sign.title === title, `${title}吊牌须采用护士站同款版式`);
  h.scene.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(board);
  assert(bounds.min.y > 2.71 && Math.abs(bounds.max.y - h.built[0].floor.ceiling) < .008,
    `${title}吊牌须保留通行净高并连接实际吊顶`);
  const faces = board.children.filter(o => o.isMesh && o.material.map);
  assert(faces.length === 2, `${title}吊牌须有两个独立可读牌面`);
  let sightRays = 0, ceilingRays = 0, fittingChecks = 0, ceilingTileRays = 0;
  for (const face of faces) {
    const p = face.getWorldPosition(new THREE.Vector3()), n = face.getWorldDirection(new THREE.Vector3());
    const first = new THREE.Raycaster(p.clone().addScaledVector(n, 1.25), n.clone().negate(), 0, 1.3)
      .intersectObject(scene, true).find(hit => !hit.object.material.transparent);
    assert(first?.object === face, `${title}吊牌两面均须可读且不被墙柱遮挡`); sightRays++;
  }
  for (const side of [-1, 1]) {
    const p = board.localToWorld(new THREE.Vector3(side * board.userData.sign.width * .36, .12, 0));
    const hits = new THREE.Raycaster(p, new THREE.Vector3(0, 1, 0), 0, .30).intersectObject(scene, true);
    assert(hits.some(hit => Math.abs(hit.point.y - h.built[0].floor.ceiling) < .001)
      && hits.some(hit => hit.point.y > bounds.min.y + .37 && hit.point.y < h.built[0].floor.ceiling),
      `${title}吊杆上端须有实际吊顶承托`); ceilingRays++;
    // Check the entire 70×50 mm top plate, with a 20 mm fitting margin.
    // A centre ray alone used to accept a mounting point on a light panel.
    const points = [[-.035, -.025], [.035, -.025], [.035, .025], [-.035, .025], [0, 0]]
      .map(([x, z]) => board.localToWorld(new THREE.Vector3(side * board.userData.sign.width * .36 + x, .27, z)));
    const centre = points.at(-1), zone = ceilingZoneAt(1, centre.x, centre.z);
    assert(zone && zone.kind !== 'atrium', `${title}吊牌须固定在实际低位吊顶`);
    const plate = points.slice(0, 4).map(p => [p.x, p.z]);
    for (const fitting of ceilingFittings(zone)) {
      assert(!footprintsOverlap(plate, rectangle(fitting.x, fitting.z, fitting.w + .04, fitting.d + .04, fitting.yaw)),
        `${title}吊牌顶座与${fitting.kind}灯具／风口重叠或间距不足`); fittingChecks++;
    }
    for (const point of points) {
      const hit = new THREE.Raycaster(new THREE.Vector3(point.x, h.built[0].floor.ceiling - .10, point.z),
        new THREE.Vector3(0, 1, 0), 0, .12).intersectObject(h.built[0].overhead, true)[0];
      assert(hit && Math.abs(hit.point.y - h.built[0].floor.ceiling) < .001
        && (zone.grid ? hit.object.material === MAT.ceiling
          : hit.object.material !== MAT.lightPanel && hit.object.material !== finish.fixture),
      `${title}吊牌整个顶座须落在吊顶板上`); ceilingTileRays++;
    }
  }
  return { sightRays, ceilingRays, fittingChecks, ceilingTileRays, clearance: bounds.min.y };
}

function counterBody(hit, counter) {
  for (let o = hit.object; o && o !== counter; o = o.parent) {
    if (o.userData.desktopComputer || o.userData.countertopItem || o.userData.deskPhone
      || o.userData.desktopPrinter || o.userData.sign || ['扫码拍卡一体机', '电子血压计', '分诊登记纸笔'].includes(o.name)) return false;
  }
  return !hit.object.material.transparent;
}

function checkCompleteCounterFront(THREE, counter, { start, end, front }) {
  const assert = (ok, message) => { if (!ok) throw new Error(counter.name + '：' + message); };
  const vec = (x, y, z) => new THREE.Vector3(x, y, z);
  const direction = vec(0, 0, -1).transformDirection(counter.matrixWorld);
  let fasciaRays = 0;
  const steps = Math.ceil((end - start) / .10);
  for (let i = 0; i <= steps; i++) {
    const x = start + (end - start) * i / steps;
    for (const [y, material] of [[.025, finish.skirting], [.104, finish.skirting], [.106, finish.cladding],
      [.15, finish.cladding], [.46, finish.cladding], [.68, finish.cladding]]) {
      const origin = counter.localToWorld(vec(x, y, front + .12));
      const hit = new THREE.Raycaster(origin, direction, 0, .24).intersectObject(counter, true)
        .find(hit => counterBody(hit, counter));
      assert(hit?.object.material === material && hit.distance < .17, '患者侧前板及踢脚须连续封闭，不留膝部开口'); fasciaRays++;
    }
  }
  return { fasciaRays };
}

export function checkTriageCounter(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const vec = (x, y, z) => new THREE.Vector3(x, y, z);
  const counter = h.built[0].group.getObjectByName('预检分诊 · 双层工作台');
  assert(counter, '预检分诊缺少工作台'); h.scene.updateMatrixWorld(true);
  const ray = (point, direction, length) => new THREE.Raycaster(counter.localToWorld(vec(...point)),
    vec(...direction).transformDirection(counter.matrixWorld), 0, length).intersectObject(counter, true)
    .filter(hit => counterBody(hit, counter));
  const heightAt = (x, z) => ray([x, 1.4, z], [0, -1, 0], 1.5)[0]?.point.y;
  const near = (a, b) => Math.abs(a - b) < .002;
  for (const x of [-1.50, -.75, -.10]) assert(near(heightAt(x, .34), .96) && near(heightAt(x, -.24), .75),
    '分诊站立服务区与员工低工作台须各自水平');
  for (const x of [.66, 1.16, 1.65]) for (const z of [.34, .10, -.24])
    assert(near(heightAt(x, z), .75), '分诊患者侧低台须与内侧台面连成实际水平服务面');
  const transition = Array.from({ length: 29 }, (_, i) => heightAt(-.02 + .56 * i / 28, .34));
  assert(near(transition[0], .96) && near(transition.at(-1), .75)
    && transition.slice(1).every((y, i) => y <= transition[i] + .0001 && transition[i] - y < .014),
  '分诊高低服务面须平顺下降，无台阶或中间凸起');
  assert(transition[1] > .959 && transition.at(-2) < .751, '分诊过渡弧线须平顺接入两端平台');
  let corners = 0, patientDevices = 0, supports = 0, staffKneeRays = 0;
  for (const side of [-1, 1]) {
    const top = side < 0 ? .96 : .75;
    assert([.25, -.13, -.34].every(z => near(heightAt(side * 1.87, z), top)), '分诊两端高低台须连续转过圆角');
    assert(heightAt(side * 1.99, .382) === undefined, '分诊台外角须保留真实弧形轮廓');
    for (const [y, material] of [[.03, finish.skirting], [.46, finish.cladding], [top - .028, finish.clay]]) {
      const hit = ray([side * 2.09, y, -.22], [-side, 0, 0], .20)[0];
      assert(hit?.object.material === material, '分诊侧面饰面、踢脚及高低饰条须连续回包');
    }
    corners++;
  }
  for (const [name, top] of [['扫码拍卡一体机', .75], ['电子血压计', .96], ['分诊登记纸笔', .75]]) {
    const device = counter.getObjectByName(name);
    assert(device?.parent === counter && near(device.position.y, top), '分诊患者设备须落在对应的高低台上：' + name);
    assert(near(heightAt(device.position.x, device.position.z), top), '分诊患者设备缺少台面承托：' + name);
    patientDevices++;
  }
  const computers = counter.children.filter(o => o.userData.desktopComputer);
  assert(computers.length === 2, '分诊须保留两套电脑');
  for (const pc of computers) {
    assert(near(pc.position.y, .75), '分诊电脑须落在员工低台');
    for (const item of pc.children.filter(o => o.userData.computerPeripheral && o.userData.computerPeripheral !== 'mouse')) {
      const box = new THREE.Box3().setFromObject(item), p = counter.worldToLocal(box.getCenter(vec()));
      assert(near(heightAt(p.x, p.z), .75), '分诊电脑外设缺少低台承托'); supports++;
    }
  }
  for (const x of [-.75, .75]) for (const dx of [-.20, 0, .20]) for (const y of [.18, .45, .68]) {
    assert(!ray([x + dx, y, -.48], [0, 0, 1], .36).length, '分诊员工工位腿部空间受阻'); staffKneeRays++;
  }
  return { transitionRays: transition.length, corners, patientDevices, supports, staffKneeRays,
    front: checkCompleteCounterFront(THREE, counter, { start: -1.70, end: 1.70, front: .40 }) };
}

export function checkGuideCounter(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const vec = (x, y, z) => new THREE.Vector3(x, y, z);
  const scene = h.built[0].group, counter = scene.getObjectByName('导医 · 圆角高低工作台');
  assert(counter, '导医台未加载'); h.scene.updateMatrixWorld(true);
  const result = { cornerRays: 0, itemSupports: 0, kneePaths: 0, travelSamples: 0 };
  const ray = (point, direction, distance, root = counter) => new THREE.Raycaster(
    counter.localToWorld(vec(...point)), vec(...direction).transformDirection(counter.matrixWorld), 0, distance)
    .intersectObject(root, true).filter(hit => root === counter ? counterBody(hit, counter) : !hit.object.material.transparent);
  const heightAt = (x, z) => ray([x, 1.3, z], [0, -1, 0], 1.4)[0]?.point.y;
  for (const x of [2.95, 3.75, 4.15]) {
    assert(Math.abs(heightAt(x, -.12) - .96) < .002 && Math.abs(heightAt(x, -.60) - .75) < .002,
      '导医台高低两层台面须有实际可使用的水平面');
  }
  for (const x of [.55, 1.15, 1.80]) for (const z of [-.12, -.40, -.60])
    assert(Math.abs(heightAt(x, z) - .75) < .002, '导医患者侧低台须连至外缘，与员工台面同高');
  const transition = Array.from({ length: 31 }, (_, i) => heightAt(2 + .60 * i / 30, -.12));
  assert(Math.abs(transition[0] - .75) < .002 && Math.abs(transition.at(-1) - .96) < .002
    && transition.slice(1).every((y, i) => y >= transition[i] - .0001 && y - transition[i] < .012),
  '导医高低台须平顺上升，无台阶或中间凸起');
  assert(transition[1] < .751 && transition.at(-2) > .959, '导医过渡弧线须平顺接入两端平台');
  result.transitionRays = transition.length;
  // Sample actual surfaces through the CAD bend, including trim and plinth.
  for (let i = 0; i <= 16; i++) {
    const angle = i * Math.PI / 32, cx = 4.5487, cz = -.5016;
    const s = Math.sin(angle), c = Math.cos(angle);
    assert(Math.abs(heightAt(cx + s * .38, cz + c * .38) - .96) < .002, '导医高台转角须连续等高');
    for (const [y, material] of [[.03, finish.skirting], [.46, finish.cladding], [.932, finish.teal]]) {
      const hit = ray([cx + s * .62, y, cz + c * .62], [-s, 0, -c], .20)[0];
      assert(hit?.object.material === material, '导医台圆角饰面、饰条及踢脚不得断开'); result.cornerRays++;
    }
  }
  for (const z of [-1.05, -1.6, -2.60])
    assert(Math.abs(heightAt(4.88, z) - .96) < .002, '导医高台短边须连续延伸至东墙');
  for (const [y, x] of [[.03, 4.9853], [.46, 5.0063], [.932, 5.0473]]) {
    const casing = ray([x, y, -2.78], [0, 0, 1], .16)[0];
    const wall = ray([x, y, -2.64], [0, 0, -1], .10, scene)
      .find(hit => { for (let o = hit.object; o; o = o.parent) if (o === counter) return false; return true; });
    assert(casing && wall && casing.point.distanceTo(wall.point) < .002, '导医台短边必须收至原东墙');
  }
  const supported = counter.children.filter(o => o.userData.countertopItem || o.userData.desktopComputer
    || o.userData.deskPhone || o.userData.desktopPrinter);
  assert(counter.children.filter(o => o.userData.countertopItem).length === 4, '导医高台缺少日常用品');
  for (const item of supported) {
    const parts = new Set(); item.traverse(o => parts.add(o));
    const box = new THREE.Box3().setFromObject(item), centre = box.getCenter(vec());
    const support = new THREE.Raycaster(vec(centre.x, box.min.y + .002, centre.z), vec(0, -1, 0), 0, .012)
      .intersectObject(counter, true).find(hit => !parts.has(hit.object) && !hit.object.material.transparent);
    assert(support && box.min.y - support.point.y < .005, '导医台物品须落在台面内：' + item.name);
    result.itemSupports++;
  }
  const chairs = []; scene.traverse(o => { if (o.name === '导医 · 工位椅') chairs.push(o); });
  assert(chairs.length === 2, '导医台须保留两个原图工位');
  for (const chair of chairs) for (const x of [-.20, 0, .20]) for (const y of [.3, .6]) {
    const from = chair.localToWorld(vec(x, y, .16));
    assert(!new THREE.Raycaster(from, chair.getWorldDirection(vec()), 0, .58).intersectObject(counter, true).length,
      '导医台工位须保留腿部净空'); result.kneePaths++;
  }
  for (const [a, b] of [[[45.7, 16.9], [45.7, 21.4]], [[48.6, 16.6], [48.6, 20.4]]]) {
    const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .05);
    for (let i = 0; i <= steps; i++) {
      assert(h.built[0].collision.clear(a[0] + (b[0] - a[0]) * i / steps,
        a[1] + (b[1] - a[1]) * i / steps, .235, false), '导医台内外通路受阻'); result.travelSamples++;
    }
  }
  result.front = checkCompleteCounterFront(THREE, counter, { start: .42, end: 4.50, front: 0 });
  return result;
}

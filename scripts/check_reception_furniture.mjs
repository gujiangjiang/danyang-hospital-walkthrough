import { wheelchair } from '../src/props.js';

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
  const near = (actual, expected) => Math.abs(actual - expected) < .008;
  const result = { nurseStations: 0, kneePaths: 0, shelfPaths: 0, patientDevices: 0, triageWindowPaths: 0,
    kiosks: 0, wheelchairs: 0 };

  h.scene.updateMatrixWorld(true);
  for (const [floor, unit, expectedSeats, length] of [[1, '抢救大厅', 2, 5.31], [3, 'EICU', 2, 4.98], [3, '急诊病房', 4, 6.482]]) {
    const scene = h.built[floor - 1].group;
    const counter = scene.getObjectByName(`${unit} · 护士站工作台`);
    assert(counter, `${unit}缺少护士站工作台`);
    const tops = Array.from({ length: 19 }, (_, i) => heightAt(counter, .21 + i * (length - .42) / 18, -.13));
    assert(near(tops[0], .99) && near(tops.at(-1), .76) && tops.slice(1).every((y, i) => y <= tops[i] + .008),
      `${unit}须从高端一次过渡到低端`);
    for (const x of [.21, length / 2, length - .21])
      assert(frontHit(counter, x, .025, .075, -1), `${unit}的前板下方须有连续落地踢脚`);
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
  const triage = first.getObjectByName('预检分诊 · 双层工作台');
  assert(triage, '预检分诊缺少双层工作台');
  for (const x of [-1.5, 0, 1.5]) {
    assert(near(heightAt(triage, x, -.24), .75) && near(heightAt(triage, x, .25), .96),
      '预检分诊内外两层台面须各自保持水平');
  }
  const computers = triage.children.filter(o => o.userData.desktopComputer);
  assert(computers.length === 2 && computers.every(pc => near(pc.position.y, .75)
    && new THREE.Box3().setFromObject(pc).max.y > .96), '分诊电脑须由内侧低台承托且露出屏幕');
  for (const x of [-1.47, 1.47]) for (const y of [.81, .87]) {
    const hit = frontHit(triage, x, y, .045, 1);
    assert(hit?.distance > .25 && hit.distance < .32, '分诊高台下须有员工侧开口的收纳格');
    result.shelfPaths++;
  }
  for (const name of ['扫码拍卡一体机', '电子血压计', '分诊登记纸笔']) {
    const device = triage.getObjectByName(name);
    assert(device?.parent === triage && near(device.position.y, .96), `患者设备须放在外侧高台：${name}`);
    const support = cast(triage, device.localToWorld(vec(0, .004, 0)), vec(0, -1, 0), .022)
      .find(hit => opaque(hit) && hit.point.y <= .9601);
    assert(support && near(support.point.y, .96), `患者设备缺少台面支撑：${name}`);
    result.patientDevices++;
  }

  const diagonal = Math.SQRT1_2, normal = vec(diagonal, 0, diagonal);
  const throughWindow = (offset, y, length) => cast(first,
    vec(26.263 + offset * diagonal, y, 42.434 - offset * diagonal).addScaledVector(normal, -1.20), normal, length);
  for (const offset of [-.42, .42]) for (const y of [1.17, 1.65, 2.28]) {
    const hits = throughWindow(offset, y, 1.29);
    assert(hits.some(hit => hit.object.userData.architecturalGlass?.kind === 'window') && !hits.some(opaque),
      '预检分诊采光口须通视到原外窗，不能有背板遮挡');
    result.triageWindowPaths++;
  }
  for (const y of [.52, 2.82]) assert(throughWindow(0, y, .6).some(opaque), '采光口上下须保留背景墙');

  first.traverse(o => {
    if (o.name !== '自助服务终端') return;
    const screen = o.getObjectByName('自助终端 · 竖屏');
    const logo = o.getObjectByName('丹阳市人民医院院徽');
    const name = o.getObjectByName('自助终端 · 丹阳市人民医院');
    assert(screen?.geometry.parameters.height > screen?.geometry.parameters.width && logo && name
      && logo.position.y < .8 && name.position.y < logo.position.y, '自助终端须有竖屏及下部院徽与院名');
    const bounds = new THREE.Box3().setFromObject(o, true);
    assert(near(bounds.min.y, 0) && bounds.max.x - bounds.min.x < .61 && bounds.max.z - bounds.min.z < .53,
      '自助终端须落地且不超出原停放范围');
    result.kiosks++;
  });
  assert(result.kiosks === 4, '四处自助终端停放点都须使用新模型');

  const model = wheelchair();
  const bounds = new THREE.Box3().setFromObject(model);
  const axle = new THREE.Box3().setFromObject(model.getObjectByName('轮椅 · 后轮轴'));
  assert(bounds.max.x - bounds.min.x < .64 && near(bounds.min.y, 0)
    && axle.min.x > bounds.min.x + .02 && axle.max.x < bounds.max.x - .02, '轮椅后轴须收在后轮内，轮胎须落地');
  for (const b of h.built) b.group.traverse(o => { if (o.name === '轮椅') result.wheelchairs++; });
  assert(result.wheelchairs === 3, '原轮椅停放点须使用修正后的模型');
  return result;
}

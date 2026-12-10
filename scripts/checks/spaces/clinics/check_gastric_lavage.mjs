// Spatial checks for the original M1023 doors and the working side of the bed.
export async function checkGastricLavage(h, THREE) {
  const assert = (ok, text) => { if (!ok) throw new Error(text); };
  const { inPolygon } = await import('../../shared/scene-geometry.mjs');
  const { footprintsOverlap, openingClearances } = await import('../../../../src/scene/spatial/opening-clearance.js');
  const { MAT } = await import('../../../../src/render/materials/palette.js');
  const b = h.built[0], view = b.floor.views.find(v => v.name === '洗胃室');
  assert(view, '地图缺少洗胃室入口');
  await h.go(1, view.x, view.z, view.lookX, view.lookZ, 0, view.pitch);
  b.group.updateMatrixWorld(true);
  const room = b.floor.districts.find(r => r.sourceLabel === '洗胃');
  const signs = [], furniture = new Map();
  const connection = [33.9195, 26.101];
  b.group.traverse(o => {
    if (o.userData.gastricLavageEntrance) signs.push(o);
    if (o.userData.gastricLavage) furniture.set(o.userData.gastricLavage, o);
    if (['room', 'wall-room'].includes(o.userData.sign?.kind)) {
      const pos = o.getWorldPosition(new THREE.Vector3());
      assert(Math.abs(pos.x - connection[0]) > .02 || Math.abs(pos.z - connection[1]) > .37,
        '内连门不得安装房间门牌');
    }
  });
  assert(signs.length === 2, '抢救区进入洗胃室的两扇门都须有门牌');
  const publicEntries = [[31.2, 25.51], [31.2, 26.6915]];
  for (const [x, z] of publicEntries) {
    const plate = signs.find(s => Math.hypot(s.userData.gastricLavageEntrance.at[0] - x,
      s.userData.gastricLavageEntrance.at[1] - z) < .005);
    assert(plate && plate.userData.sign.title === '洗胃室' && plate.userData.roomWallPlaque
      && Math.abs(plate.userData.sign.width - .30) < .001,
      '两处门牌必须同名同尺寸');
    const front = plate.getWorldDirection(new THREE.Vector3());
    const approach = plate.getWorldPosition(new THREE.Vector3()).addScaledVector(front, .65);
    assert(front.x < -.99 && approach.x < x, '两块门牌正面必须朝西侧抢救区');
    const ray = new THREE.Raycaster(approach, front.clone().negate(), 0, .9);
    const hit = ray.intersectObject(b.group, true)[0];
    assert(hit?.object.material.map?.image?.getContext, '门牌文字正面被墙或门遮挡');
  }
  const required = ['贴墙洗手柜', '封闭备物柜', '治疗床', '洗胃设备车', '床头墙面设备带'];
  assert(required.every(name => furniture.has(name)), '洗胃室缺少必要设施');
  for (const item of furniture.values()) item.traverse(o => {
    assert(o.material !== MAT.mirror, '洗胃室不得残留悬空镜面');
  });
  const furnishings = [...furniture.values()].slice(0, 4);
  const boxes = furnishings.map(item => ({ name: item.name, box: new THREE.Box3().setFromObject(item) }));
  const footprints = boxes.map(({ name, box }) => ({ name, ring: [[box.min.x, box.min.z],
    [box.max.x, box.min.z], [box.max.x, box.max.z], [box.min.x, box.max.z]] }));
  for (const { name, box } of boxes) {
    assert(box.min.y <= .035 && box.min.y >= -.005, '落地设备不可悬空：' + name);
    for (const x of [box.min.x, box.max.x]) for (const z of [box.min.z, box.max.z])
      assert(inPolygon(room.poly, x, z), '设备越过原房间墙线：' + name);
  }
  const roomDoors = [publicEntries[1], connection];
  const doors = roomDoors.map(([x, z]) => b.doors.find(d => Math.hypot(d.x - x, d.z - z) < .005));
  const openings = openingClearances(b.floor).filter(opening =>
    roomDoors.some(([x, z]) => Math.hypot(opening.x - x, opening.z - z) < .005));
  for (const [i, a] of footprints.entries()) {
    for (const b of footprints.slice(i + 1)) assert(!footprintsOverlap(a.ring, b.ring), '室内设备互相重叠');
    for (const opening of openings) assert(!footprintsOverlap(a.ring, opening.polygon), '设备侵入门扇及进门净空');
  }
  assert(Math.abs(boxes[0].box.min.z - 26.23) < .05, '洗手柜背面必须贴北墙');
  assert(Math.abs(boxes[1].box.min.x - 31.33) < .05, '备物柜背面必须贴西墙');

  const paths = [
    [[30.55, 26.6915], [31.90, 26.6915], [31.90, 27.22], [32.55, 27.22], [32.55, 28.30], [33.55, 28.30]],
    [[33.9195, 25.93], [33.9195, 27.22], [32.55, 27.22]],
  ];
  let samples = 0, playerSteps = 0;
  for (const path of paths) for (let j = 1; j < path.length; j++) {
    const a = path[j - 1], z = path[j], n = Math.ceil(Math.hypot(z[0] - a[0], z[1] - a[1]) / .025);
    for (let i = 0; i <= n; i++) {
      const x = a[0] + (z[0] - a[0]) * i / n, y = a[1] + (z[1] - a[1]) * i / n;
      assert(b.collision.clear(x, y, .40, false), `入口与床旁须有连续0.80米净宽：${x},${y}`);
      samples++;
    }
  }
  try {
    for (const mode of ['auto', 'manual']) for (const points of paths) {
      await h.go(1, ...points[0], ...points[1], 0);
      const player = h.player;
      for (const target of [...points.slice(1), ...points.slice(0, -1).reverse()]) {
        player.resetInput();
        const p = player.position;
        const steps = Math.ceil(Math.hypot(p.x - target[0], p.z - target[1]) / .025);
        for (let i = 0; i < steps + 160; i++) {
          const remaining = Math.hypot(p.x - target[0], p.z - target[1]);
          if (remaining < .0001) break;
          player.yaw = Math.atan2(p.x - target[0], p.z - target[1]);
          player.keys.add('KeyW'); player.keyDeadline = Infinity; player.speed = 1.72;
          const dt = Math.min(.025, remaining) / 1.72;
          if (mode === 'manual') for (const door of doors) {
            if (Math.hypot(p.x - door.x, p.z - door.z) < 1.7 && door.canReach(p)) door.activate();
          }
          for (const door of b.doors) door.update(dt, p, mode);
          player.update(dt, b.collision, false); playerSteps++;
        }
        assert(Math.hypot(p.x - target[0], p.z - target[1]) < .001, `${mode}模式实际行走受阻：${target}`);
      }
    }
  } finally {
    h.player.resetInput();
    for (const door of b.doors) { door.hold = 0; door.update(10, null, 'manual'); }
  }
  h.ui.guide(1);
  const button = [...document.querySelectorAll('#viewList button')]
    .find(button => button.querySelector('strong')?.textContent === '洗胃室');
  assert(button, '楼层地图未显示洗胃室');
  button.closest('details').open = true; button.click();
  await new Promise((resolve, reject) => {
    const end = performance.now() + 15000;
    const tick = () => {
      if (Math.hypot(h.player.position.x - view.x, h.player.position.z - view.z) < .01
        && !document.querySelector('[aria-busy="true"]')) return resolve();
      if (performance.now() > end) return reject(new Error('洗胃室地图跳转超时'));
      requestAnimationFrame(tick);
    };
    tick();
  });
  assert(Math.hypot(h.player.position.x - view.x, h.player.position.z - view.z) < .01, '洗胃室地图跳转落点错误');
  return { signs: signs.length, furnishings: furniture.size, clearance: .80, samples, playerSteps };
}

// Inspect actual staff furniture and the meeting layout, including
// complete collisions, visible screen/logo faces and continuous walking.
export function checkCareSpaces(h, THREE) {
  const assert = (ok, text) => { if (!ok) throw new Error(text); };
  const b = h.built[1], y0 = b.floor.y;
  const result = { staffBeds: 0, meetingChairs: 0, furnitureVertices: 0, screenRays: 0, logoRays: 0,
    computerSupport: 0, routeSamples: 0, playerSteps: 0, doorModes: 0 };
  h.scene.updateMatrixWorld(true);
  const all = [];
  b.group.traverse(o => { if (o.userData.staffBed) all.push(o); });
  for (const anchor of [[57.616, 14.271], [45.851, 19.212], [62.234, 13.268]]) {
    const bed = all.find(o => Math.hypot(o.position.x - anchor[0], o.position.z - anchor[1]) < 1.4);
    assert(bed?.userData.staffBed.domestic, '二层医护值班房必须使用普通床');
    const box = new THREE.Box3().setFromObject(bed);
    assert(box.max.y - y0 < .85 && Math.min(box.max.x - box.min.x, box.max.z - box.min.z) < 1,
      '普通床不应保留病床护栏或宽轮架');
    result.staffBeds++;
  }
  const room = b.group.getObjectByName('急诊示教会议室');
  assert(room && room.userData.meetingRoom, '缺少专用示教会议室');
  const table = room.children.find(o => o.userData.meetingFurniture === 'table');
  assert(table && Math.abs(table.position.x - 38.693) < .01 && Math.abs(table.position.z - 19.575) < .01,
    '中央长桌须从原位向西退0.75米');
  const chairs = room.children.filter(o => o.userData.meetingFurniture === 'chair');
  const sideSeats = chairs.filter(o => o.position.x < table.position.x + 2);
  assert(chairs.length === 14 && sideSeats.length === 12 && sideSeats.filter(o => o.position.z < table.position.z).length === 6,
    '长桌两侧须各有6席，靠东侧讲台的短边须有2席');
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
  assert(screen.position.x > 43.8 && face.getWorldDirection(new THREE.Vector3()).x < -.99, '大屏须移至东墙并朝向室内');
  for (const dz of [-.8, 0, .8]) {
    const target = face.localToWorld(new THREE.Vector3(dz, .12, 0));
    const origin = target.clone().add(new THREE.Vector3(-2.2, 0, 0));
    const hit = new THREE.Raycaster(origin, target.clone().sub(origin).normalize(), 0, 2.3)
      .intersectObject(b.group, true).find(v => !v.object.material.transparent);
    assert(hit?.object === face, '会议大屏须朝室内且保持可见'); result.screenRays++;
  }
  const stage = room.children.find(o => o.userData.meetingFurniture === 'stage');
  const lectern = room.children.find(o => o.userData.meetingFurniture === 'lectern');
  assert(stage?.position.x > 43 && lectern?.position.x > 43, '讲台与讲话桌须移至东墙一侧');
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
  for (const door of b.doors) { door.hold = 0; door.update(10, null, 'manual'); }
  const paths = [
    [[42.93, 15.95], [42.93, 17.55], [41.855, 17.55], [41.855, 21.82], [36, 21.82], [36, 18.83], [34.20, 18.83]],
    [[42.93, 15.95], [42.93, 17.68], [36, 17.68], [36, 18.83]],
  ];
  for (const path of paths) for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], z = path[i], n = Math.ceil(Math.hypot(z[0] - a[0], z[1] - a[1]) / .04);
    for (let j = 0; j <= n; j++) {
      const x = a[0] + (z[0] - a[0]) * j / n, pz = a[1] + (z[1] - a[1]) * j / n;
      assert(b.collision.clear(x, pz, .40, false), '会议室门间／桌周0.80米通路受阻：' + x + ',' + pz);
      result.routeSamples++;
    }
  }
  const doors = b.doors.filter(d => Math.hypot(d.x - 42.94, d.z - 16.578) < 1
    || Math.hypot(d.x - 34.80, d.z - 18.828) < 1);
  assert(doors.length === 2, '会议室两处原门须保留');
  try {
    for (const mode of ['manual', 'auto']) {
      for (const route of paths) {
        h.go(2, ...route[0], ...route[1]);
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
            player.speed = 1.72; player.update(dt, b.collision, false); result.playerSteps++;
          }
          assert(Math.hypot(p.x - target[0], p.z - target[1]) < .001, '会议室实际往返受阻：' + mode + ' / ' + target);
        }
        player.resetInput();
      }
      result.doorModes++;
    }
  } finally { h.player.resetInput(); for (const d of doors) { d.hold = 0; d.update(10, null, 'manual'); } }
  return result;
}
